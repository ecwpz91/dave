#!/usr/bin/env bash
# Remove all D.A.V.E. suite resources from the current (or -n) namespace so the
# next `kubectl apply -k .deploy/k8s` starts from a clean slate (empty PVCs,
# no Routes/Services/Deployments). Prefer kubectl; use oc for OpenShift Routes
# and project display when available.
#
# Usage:
#   .deploy/k8s/cleanup.sh              # confirm, then delete in current namespace
#   .deploy/k8s/cleanup.sh -n mynamespace
#   .deploy/k8s/cleanup.sh -y           # skip confirmation
#   .deploy/k8s/cleanup.sh --keep-pull-secret
#
set -euo pipefail

# This script lives next to kustomization.yaml under .deploy/k8s/
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
K8S_ROOT="${SCRIPT_DIR}"

YES=0
KEEP_PULL_SECRET=0
NS=""

usage() {
  cat <<'EOF'
Usage: cleanup.sh [-n NAMESPACE] [-y|--yes] [--keep-pull-secret] [-h|--help]

Deletes D.A.V.E. Deployments, Services, Routes, ConfigMaps, Secrets, PVCs,
and the optional pvc-helper Pod in the target namespace so a demo can be
re-applied from scratch.

  -n NAMESPACE         Namespace (default: current kubectl context namespace)
  -y, --yes            Do not prompt for confirmation
  --keep-pull-secret   Leave the shared quayio pull secret in place
  -h, --help           Show this help
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    -n)
      NS="${2:?-n requires a namespace}"
      shift 2
      ;;
    -y|--yes)
      YES=1
      shift
      ;;
    --keep-pull-secret)
      KEEP_PULL_SECRET=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

need_cmd() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "error: required command not found: $1" >&2
    exit 1
  }
}

need_cmd kubectl

if [[ -z "$NS" ]]; then
  NS="$(kubectl config view --minify -o jsonpath='{.contexts[0].context.namespace}' 2>/dev/null || true)"
  if [[ -z "$NS" ]]; then
    NS="default"
  fi
fi

ns_args=(-n "$NS")

have_oc=0
if command -v oc >/dev/null 2>&1; then
  have_oc=1
fi

echo "D.A.V.E. cleanup target namespace: ${NS}"
if [[ "$have_oc" -eq 1 ]]; then
  # oc shows OpenShift project metadata when the namespace is a project.
  oc project "$NS" >/dev/null 2>&1 || true
  oc project -q 2>/dev/null || true
fi

if [[ ! -d "$K8S_ROOT" ]]; then
  echo "error: kustomize root not found: $K8S_ROOT" >&2
  exit 1
fi

echo
echo "Will remove (if present):"
echo "  - Deployments: dave-api-deployment, dave-ui-deployment, dave-db-deployment"
echo "  - Services / Routes / ConfigMaps / Secrets from .deploy/k8s"
echo "  - PVCs: dave-db-pgdata, dave-db-ingest-data  (destroys DB + ingest data)"
echo "  - Pod: pvc-helper (manual ingest helper)"
if [[ "$KEEP_PULL_SECRET" -eq 0 ]]; then
  echo "  - Secret: quayio (shared registry pull secret)"
else
  echo "  - Secret: quayio (kept)"
fi
echo

if [[ "$YES" -ne 1 ]]; then
  read -r -p "Type 'yes' to permanently delete these resources in '${NS}': " confirm
  if [[ "$confirm" != "yes" ]]; then
    echo "Aborted."
    exit 1
  fi
fi

delete_ignore() {
  # kubectl/oc return non-zero when nothing matches even with --ignore-not-found
  # in some versions; never fail the script for missing objects.
  "$@" 2>/dev/null || true
}

echo "==> Removing ingest helper pod (if any)"
delete_ignore kubectl delete pod pvc-helper "${ns_args[@]}" --wait=false --ignore-not-found=true

echo "==> Scaling/deleting Deployments so PVCs can unbind"
delete_ignore kubectl delete deployment \
  dave-api-deployment \
  dave-ui-deployment \
  dave-db-deployment \
  "${ns_args[@]}" --wait=true --timeout=180s --ignore-not-found=true

echo "==> Deleting Kustomize suite (.deploy/k8s)"
# Prefer declarative delete of the same tree used to apply.
delete_ignore kubectl delete -k "$K8S_ROOT" "${ns_args[@]}" --wait=false --ignore-not-found=true

echo "==> Ensuring named leftovers are gone"
delete_ignore kubectl delete svc \
  dave-api-service dave-ui-service dave-db-service \
  "${ns_args[@]}" --ignore-not-found=true --wait=false

delete_ignore kubectl delete configmap dave-ui-config \
  "${ns_args[@]}" --ignore-not-found=true --wait=false

delete_ignore kubectl delete secret \
  ai-model-secret dave-db-secret \
  "${ns_args[@]}" --ignore-not-found=true --wait=false

if [[ "$KEEP_PULL_SECRET" -eq 0 ]]; then
  delete_ignore kubectl delete secret quayio \
    "${ns_args[@]}" --ignore-not-found=true --wait=false
fi

delete_ignore kubectl delete pvc \
  dave-db-pgdata dave-db-ingest-data \
  "${ns_args[@]}" --ignore-not-found=true --wait=false

# OpenShift Routes are in the kustomize tree; oc is clearer when the CRD is present.
if [[ "$have_oc" -eq 1 ]]; then
  echo "==> Removing OpenShift Routes (oc)"
  delete_ignore oc delete route dave-api-route dave-ui-route \
    "${ns_args[@]}" --ignore-not-found=true --wait=false
else
  delete_ignore kubectl delete route.route.openshift.io \
    dave-api-route dave-ui-route \
    "${ns_args[@]}" --ignore-not-found=true --wait=false
fi

echo "==> Sweep by suite labels"
delete_ignore kubectl delete deploy,svc,cm,secret,pvc,pod \
  -l 'app in (dave-api,dave-ui,dave-db)' \
  "${ns_args[@]}" --ignore-not-found=true --wait=false

delete_ignore kubectl delete deploy,svc,cm,secret,pvc,pod \
  -l app.kubernetes.io/name=dave \
  "${ns_args[@]}" --ignore-not-found=true --wait=false

if [[ "$have_oc" -eq 1 ]]; then
  delete_ignore oc delete route \
    -l 'app in (dave-api,dave-ui,dave-db)' \
    "${ns_args[@]}" --ignore-not-found=true --wait=false
fi

echo "==> Waiting for PVCs to finish terminating (up to 120s)"
deadline=$((SECONDS + 120))
while (( SECONDS < deadline )); do
  left="$(kubectl get pvc dave-db-pgdata dave-db-ingest-data "${ns_args[@]}" \
    -o name 2>/dev/null | wc -l | tr -d ' ')"
  if [[ "${left:-0}" -eq 0 ]]; then
    break
  fi
  sleep 2
done

echo
echo "Remaining D.A.V.E.-named resources in ${NS} (should be empty):"
kubectl get deploy,svc,cm,secret,pvc,pod \
  "${ns_args[@]}" 2>/dev/null \
  | grep -E 'NAME|dave-|quayio|pvc-helper|ai-model' || echo "(none matched)"

if [[ "$have_oc" -eq 1 ]]; then
  echo
  echo "Remaining Routes:"
  oc get route "${ns_args[@]}" 2>/dev/null \
    | grep -E 'NAME|dave-' || echo "(none matched)"
fi

echo
echo "Cleanup finished. Re-apply with:"
echo "  kubectl apply -f ${K8S_ROOT}/registry-pull-secret.yaml -n ${NS}"
if [[ "$have_oc" -eq 1 ]]; then
  echo "  oc secrets link default quayio --for=pull -n ${NS}"
fi
echo "  kubectl apply -k ${K8S_ROOT} -n ${NS}"
echo
echo "Reload ingest PDFs via pvc-helper after the DB is back (see database/pvc-helper/)."
