#!/bin/bash
# Local debugging for rootless Podman + RHEL postgresql image.
#
# Rootless Podman: use --tmpfs /tmp (postgres needs a writable /tmp for socket lock files).
#
# When pg_ctl fails, the FATAL line is usually ONLY in:
#   /var/lib/pgsql/data/userdata/log/postgresql-*.log
# On failure this script copies those logs out and keeps them under .debug-postgres-logs-*.
# On success (exit 0) the debug log directory is removed so the tree stays clean.
#
# Usage (lines below starting with "#" are documentation only — run the commands in your shell without the leading #):
#   ./scripts/debug-postgres.sh [image:tag]           # one-shot: blocks until the DB process exits
#   ./scripts/debug-postgres.sh -i [image:tag]        # interactive (Ctrl+C to stop)
#
# Optional bind-mount for ingest PDFs (otherwise the image uses whatever was COPY'd at build under
#   root/opt/app-root/src/data/ — if that directory had no PDFs at build time, /opt/app-root/src/data
#   in the container may be empty and the loader will skip or only see image-baked files):
#   EXTRA_PODMAN_ARGS="-v $PWD/testdata:/opt/app-root/src/data:Z" ./scripts/debug-postgres.sh -i quay.io/ecwpz91/dave-db:latest

set -euo pipefail

MODE=oneshot
if [[ "${1:-}" == "-i" || "${1:-}" == "--interactive" ]]; then
  MODE=interactive
  shift
fi

IMAGE="${1:-quay.io/ecwpz91/dave-db:latest}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
cd "$PROJECT_ROOT"

PODMAN_ARGS=(
  --tmpfs /tmp:rw,nosuid,nodev,size=128m
  -p "${POSTGRESQL_PORT_MAP:-5432:5432}"
  -e "POSTGRESQL_USER=${POSTGRESQL_USER:-app}"
  -e "POSTGRESQL_PASSWORD=${POSTGRESQL_PASSWORD:-secret}"
  -e "POSTGRESQL_DATABASE=${POSTGRESQL_DATABASE:-appdb}"
  -e "POSTGRESQL_ADMIN_PASSWORD=${POSTGRESQL_ADMIN_PASSWORD:-adminsecret}"
)

if [[ "$MODE" == interactive ]]; then
  echo "Interactive run (Ctrl+C to stop). --tmpfs /tmp enabled."
  echo "Image: $IMAGE"
  echo
  # shellcheck disable=SC2086
  exec podman run --rm -it "${PODMAN_ARGS[@]}" ${EXTRA_PODMAN_ARGS:-} "$IMAGE"
fi

CNAME="pgdebug-${RANDOM}"
LOGDIR="${PROJECT_ROOT}/.debug-postgres-logs-${CNAME}"
rm -rf "${LOGDIR}"
mkdir -p "${LOGDIR}"

echo "One-shot run; container name: ${CNAME}"
echo "If startup fails, PostgreSQL messages from userdata/log will be printed below."
echo "Image: $IMAGE"
echo

set +e
# shellcheck disable=SC2086
podman run --name "${CNAME}" "${PODMAN_ARGS[@]}" ${EXTRA_PODMAN_ARGS:-} "$IMAGE"
RC=$?
set -e

if podman inspect "${CNAME}" >/dev/null 2>&1; then
  if [[ "$RC" -ne 0 ]]; then
    if podman cp "${CNAME}:/var/lib/pgsql/data/userdata/log/." "${LOGDIR}/" 2>/dev/null; then
      shopt -s nullglob
      logfiles=("${LOGDIR}"/*.log)
      shopt -u nullglob
      if [[ ${#logfiles[@]} -gt 0 ]]; then
        echo ""
        printf '%s\n' "---------- PostgreSQL log files: ${LOGDIR} ----------"
        for f in "${logfiles[@]}"; do
          echo "--- $(basename "$f") ---"
          tail -n 120 "$f"
        done
        echo "---------- end ----------"
      else
        echo "No *.log under userdata/log; listing copied tree:"
        find "${LOGDIR}" -type f -print 2>/dev/null || true
      fi
    else
      echo "Could not copy userdata/log from container."
      echo "---------- podman logs ${CNAME} (last 80 lines) ----------"
      podman logs "${CNAME}" 2>&1 | tail -n 80 || true
      echo "---------- end ----------"
    fi
  fi
  podman rm -f "${CNAME}" >/dev/null 2>&1 || true
  if [[ "$RC" -eq 0 ]]; then
    rm -rf "${LOGDIR}"
    echo "Removed container ${CNAME}. Debug log directory removed (success)."
  else
    echo "Removed container ${CNAME}. Logs kept in: ${LOGDIR}"
  fi
else
  echo "Container ${CNAME} not found (already removed?)."
  if [[ "$RC" -eq 0 ]]; then
    rm -rf "${LOGDIR}"
  fi
fi

if [[ "$RC" -ne 0 ]]; then
  echo ""
  echo "If the log shows FATAL on /tmp/.s.PGSQL.*.lock: rootless Podman + /tmp permissions."
  echo "  Rebuild the image after adding root/opt/app-root/src/postgresql-cfg/00-unix-socket.conf"
  echo "  (forces unix_socket_directories=/var/run/postgresql only)."
  echo "Host port 5432 busy?  POSTGRESQL_PORT_MAP=5433:5432  $0"
fi

exit "$RC"
