# D.A.V.E. database (dave-db)

PostgreSQL with pgvector, PDF ingest hooks, and image content under `root/`. Cluster manifests live under **`.deploy/k8s/database/`**. For suite-wide context (local stack, Kustomize deploy, registry pulls), see the [repository root README](../README.md).

## Prerequisites

- Podman or Docker
- Access to `registry.redhat.io` for the RHEL PostgreSQL base image (`podman login registry.redhat.io`)

## Container image

From the **repo root** (preferred):

```bash
make -C .deploy/localhost build-database
# → quay.io/ecwpz91/dave-db:latest
```

Or from this directory:

```bash
podman build -f Containerfile -t quay.io/ecwpz91/dave-db:latest .
```

Example local run (rootless Podman needs a writable `/tmp`):

```bash
podman run -d --rm --name dave-db -p 5432:5432 \
  --tmpfs /tmp:rw,nosuid,nodev,size=128m \
  -e POSTGRESQL_USER=dave \
  -e POSTGRESQL_PASSWORD=changeme \
  -e POSTGRESQL_DATABASE=dave \
  -e POSTGRESQL_ADMIN_PASSWORD=adminchangeme \
  quay.io/ecwpz91/dave-db:latest
```

JDBC-style URL: `postgresql://dave:changeme@localhost:5432/dave`

Push (image name already matches `.deploy/k8s/database/deployment.yaml`):

```bash
make -C .deploy/localhost push-database
# or: podman push quay.io/ecwpz91/dave-db:latest
```

### Debug / foreground

`scripts/debug-postgres.sh` runs the image in the foreground (or interactive `-i`), enables `--tmpfs /tmp`, and on failure copies PostgreSQL logs from the container. Defaults for `POSTGRESQL_*` differ from the example above—export the same values you use for the API JDBC settings when debugging.

```bash
EXTRA_PODMAN_ARGS="-v $PWD/testdata:/opt/app-root/src/data:Z" \
  ./scripts/debug-postgres.sh -i quay.io/ecwpz91/dave-db:latest
```

`testdata/` holds sample PDFs for local ingest experiments.

## Ingesting documents on the cluster

To load documents into the database ingest PVC (for example PDFs via `oc cp` and the optional helper Pod), see **[`.deploy/k8s/database/pvc-helper/`](../.deploy/k8s/database/pvc-helper/)**.
