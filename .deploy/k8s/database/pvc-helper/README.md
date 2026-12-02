# PVC helper — loading documents into `dave-db-ingest-data`

Use this optional helper Pod to copy PDFs (or other ingest files) from your workstation onto the **`dave-db-ingest-data`** PVC without baking them into the database image.

The helper is **not** part of the default Kustomize stack—apply it only when loading or refreshing ingest data.

## Related PVCs (`.deploy/k8s/database/pvc.yaml`)

| PVC | Purpose |
| :--- | :--- |
| **`dave-db-pgdata`** | PostgreSQL data directory (`/var/lib/pgsql/data` in the database pod). |
| **`dave-db-ingest-data`** | Ingest input files. The Deployment mounts this at **`/opt/app-root/src/data`** (`INGEST_DATA_DIR`). |

Both claims use **ReadWriteOnce**. Only one pod should attach a given RWO volume at a time on a node—plan copy operations accordingly (see below).

## Loading PDFs with `oc cp`

1. **Scale down the database** so the ingest PVC is not mounted by the running database pod (required for typical RWO behavior):

   ```bash
   oc scale deployment/dave-db-deployment --replicas=0 -n <namespace>
   ```

2. **Run the helper pod** (`pvc-helper.yaml` in this directory). It uses a minimal UBI image, sleeps, and mounts the **same** claim as **`/mnt/data`**:

   ```bash
   oc apply -f .deploy/k8s/database/pvc-helper/pvc-helper.yaml -n <namespace>
   oc wait --for=condition=Ready pod/pvc-helper -n <namespace> --timeout=120s
   ```

3. **Copy files** from your machine into the mounted volume:

   ```bash
   oc cp ./path/to/file.pdf <namespace>/pvc-helper:/mnt/data/
   oc cp ./path/to/more-pdfs/ <namespace>/pvc-helper:/mnt/data/
   ```

4. **Remove the helper** and **bring the database back**:

   ```bash
   oc delete pod pvc-helper -n <namespace>
   oc scale deployment/dave-db-deployment --replicas=1 -n <namespace>
   ```

After the database pod starts, ingest hooks can process files under `/opt/app-root/src/data` as configured in the image and Deployment.

## Why `pvc-helper`?

The **`pvc-helper`** Pod is a lightweight way to attach **`dave-db-ingest-data`** for file transfers. Apply it only when loading or refreshing ingest data; delete it when finished.
