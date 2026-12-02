# Local container stack

Build, push, and run the D.A.V.E. suite on a laptop with Podman or Docker Compose. Images are tagged `quay.io/ecwpz91/dave-{db,api,ui}:latest` — the same names the cluster Deployments use.

Cluster manifests stay under [`.deploy/k8s/`](../k8s/). Per-service image details: [database/README.md](../../database/README.md), [backend/README.md](../../backend/README.md), [frontend/README.md](../../frontend/README.md).

## Layout

| File | Role |
| :--- | :--- |
| `Makefile` | Build, push, compose, and image cleanup. Paths are anchored to the repo root. |
| `compose.yaml` | `dave-db`, `dave-api`, and `dave-ui` on ports **5432**, **8081**, and **8080**. |
| `.env.example` | Copy to `.env` in this directory (gitignored). Compose reads it from here. |

`compose.yaml` bind-mounts `database/testdata/` at the database ingest path. To load more PDFs after the stack is up, see [Reload PDFs into the local database](#reload-pdfs-into-the-local-database).

## Prerequisites

- Podman or Docker with Compose (`CONTAINER_ENGINE=docker` if you are not using Podman).
- Rootless Podman: `podman compose` hands the stack to Docker Compose, which talks to the user API socket at `unix:///run/user/$(id -u)/podman/podman.sock`. Start that socket before `make up`, or Compose exits with `connect: no such file or directory`:

  ```bash
  systemctl --user start podman.socket
  ```

  To start it at login: `systemctl --user enable --now podman.socket`.
- `podman login registry.redhat.io` before building **dave-db** (RHEL PostgreSQL base image).
- Java 25 for the backend package step. The repo includes `backend/mvnw`.
- An OpenAI-compatible API key in `.env` for real chat responses.

## Run

From the **repo root**:

```bash
systemctl --user start podman.socket                       # rootless Podman; skip with Docker
cp .deploy/localhost/.env.example .deploy/localhost/.env   # set OPENAI_API_KEY
make -C .deploy/localhost build
make -C .deploy/localhost up
```

Or from **this directory**:

```bash
systemctl --user start podman.socket   # rootless Podman; skip with Docker
cp .env.example .env
make build
make up
```

Open **http://localhost:8080/** (UI). API health: **http://localhost:8081/health/ready**.

## Targets

| Target | What it does |
| :--- | :--- |
| `build` | Build `dave-db`, `dave-api` (Maven package, then image), and `dave-ui`. |
| `build-database` / `build-backend` / `build-frontend` | Build one image. |
| `up` / `down` / `restart` | Start, stop, or restart the compose stack. |
| `logs` / `ps` | Follow logs or show service status. |
| `push` | Push all three images (`podman login quay.io` first). |
| `clean` | Stop the stack and remove the suite images. |
| `clean-images` | Remove the suite images only. |
| `clean-volumes` | Stop the stack and delete named volumes (database data). |
| `clean-all` | Volumes and suite images. |

Override engine, registry, or tag:

```bash
make -C .deploy/localhost build CONTAINER_ENGINE=docker
make -C .deploy/localhost build REGISTRY=quay.io/other TAG=dev
```

`make help` lists the same targets.

## Reload PDFs into the local database

This is the laptop version of the cluster [pvc-helper](../k8s/database/pvc-helper/README.md) flow. On the cluster you copy files onto the **`dave-db-ingest-data`** PVC, then start the database pod so it reads **`/opt/app-root/src/data`**. Locally that path is a bind mount of **`database/testdata/`**, so you copy PDFs on the host and recreate **dave-db**.

`make up` already uses that mount, and the first boot loads whatever top-level PDFs are in `database/testdata/` at start. Use the steps below when you add or replace PDFs afterward. The named volume **`dave-db-pgdata`** stays in place; this recreates the container and keeps the existing database.

Two processes run, in order:

1. **dave-db** start hook. On every boot it runs `pdftotext` on top-level `*.pdf` files in **`INGEST_DATA_DIR`** (`/opt/app-root/src/data`) and upserts one row per file into **`documents`**. `filename` is unique, so a later load of the same name replaces `content`. The `embedding` column on that row is a placeholder zero vector.
2. **dave-api** startup (`RagIngestionStartup`). It clears the embedding store, splits each `documents` row (512 characters, 50 overlap), and writes those segments into the pgvector **`embeddings`** table. Recreate the API only after the database hook has finished, or it rebuilds the store from the rows it can see at that moment.

### 1. Copy PDFs into the ingest directory

From the repo root. The loader reads top-level `*.pdf` files only, unless **dave-db** is started with `INGEST_PDF_RECURSIVE=true`.

```bash
cp /path/to/agency-faq.pdf database/testdata/
```

`database/testdata/` already contains sample PDFs.

### 2. Recreate dave-db

From **`.deploy/localhost`**:

```bash
podman compose -f compose.yaml --project-directory . up -d --force-recreate --no-deps dave-db
```

The ingest mount in `compose.yaml` looks like this:

```yaml
services:
  dave-db:
    environment:
      INGEST_DATA_DIR: /opt/app-root/src/data
      INGEST_EMBEDDING_DIMS: "384"
    volumes:
      - dave-db-pgdata:/var/lib/pgsql/data
      - ../../database/testdata:/opt/app-root/src/data:Z
```

`:Z` relabels the host directory for SELinux under Podman. To load a different directory, change that second volume, then run the same recreate.

Follow the hook until the PDF lines finish:

```bash
podman logs -f dave-db
```

Look for `ingest:` lines. The compose healthcheck only proves Postgres accepts connections; a large directory can still be loading after that.

### 3. Recreate dave-api

```bash
podman compose -f compose.yaml --project-directory . up -d --force-recreate --no-deps dave-api
podman logs -f dave-api
```

The API log includes `RAG startup: ingested N row(s) from documents (M text segment(s) after split)` when the chunk step finishes.

### 4. Check

```bash
podman exec dave-db bash -lc \
  'PGPASSWORD="$POSTGRESQL_PASSWORD" psql -U "$POSTGRESQL_USER" -d "$POSTGRESQL_DATABASE" -h 127.0.0.1 -c "SELECT filename, length(content) FROM documents ORDER BY id;"'
```

Open **http://localhost:8080/** after that API log line. Readiness is **http://localhost:8081/health/ready**.

Removing a file from `database/testdata/` leaves its `documents` row in place. Delete that row before recreating **dave-api** when the file should drop out of the vector store:

```bash
podman exec dave-db bash -lc \
  "PGPASSWORD=\"\$POSTGRESQL_PASSWORD\" psql -U \"\$POSTGRESQL_USER\" -d \"\$POSTGRESQL_DATABASE\" -h 127.0.0.1 -c \"DELETE FROM documents WHERE filename = 'agency-faq.pdf';\""
```

With Docker, use the same flags on `docker compose`.

## Disconnected / air-gapped local setup (Ollama)

Chat uses the existing `quarkus-langchain4j-openai` client against Ollama’s OpenAI-compatible endpoint. When the API runs on the host, set **`OPENAI_BASE_URL`** to `http://localhost:11434/v1`. The `/v1` suffix is required (`backend/README.md` documents the same rule for any OpenAI-compatible base URL).

Embeddings stay in the API process. **AllMiniLmL6V2** (384 dimensions) runs on CPU through ONNX Runtime, loaded from the application classpath. Pull only a chat model in Ollama.

### 1. Install and start Ollama

**Fedora 45+**

```bash
sudo dnf install ollama
sudo systemctl enable --now ollama
```

On immutable spins (Silverblue, Kinoite, and similar), layer the package with `rpm-ostree install ollama` and reboot so it becomes active.

**macOS**

```bash
brew install ollama
brew services start ollama
```

**Optional CPU-only systemd override (Linux)**

Ollama can select an Intel iGPU via Vulkan. To force CPU execution and keep the model loaded in RAM, run `sudo systemctl edit ollama` and set:

```ini
[Service]
Environment="OLLAMA_HOST=0.0.0.0:11434"
Environment="GGML_VK_VISIBLE_DEVICES=-1"
Environment="CUDA_VISIBLE_DEVICES=-1"
Environment="ROCR_VISIBLE_DEVICES=-1"
Environment="OLLAMA_KEEP_ALIVE=-1"
```

Apply the drop-in:

```bash
sudo systemctl restart ollama
```

`GGML_VK_VISIBLE_DEVICES=-1` hides Vulkan devices, `CUDA_VISIBLE_DEVICES=-1` hides NVIDIA GPUs, and `ROCR_VISIBLE_DEVICES=-1` hides ROCm GPUs. **`OLLAMA_KEEP_ALIVE=-1`** keeps the model resident until the service stops.

### 2. Pull a non-thinking chat model

Pull a compact model that answers directly:

```bash
ollama pull llama3.2:3b
```

`gemma3:4b` is another small option (`ollama pull gemma3:4b`). Set **`OPENAI_CHAT_MODEL`** to the tag you pulled.

Thinking or reasoning models (including default **qwen3** tags) can spend the **`OPENAI_CHAT_MODEL_MAX_TOKENS`** budget (default **2048**) on reasoning tokens. The API then receives empty `message.content` and returns its empty-response fallback. Disable thinking for that model, or raise **`OPENAI_CHAT_MODEL_MAX_TOKENS`**, before you rely on one.

### 3. Configure D.A.V.E. environment variables

**API on the host (root README Quick Start B or C).** Export these in the same shell as `./mvnw quarkus:dev`. Keep the JDBC settings from B, or the in-memory settings from C.

```bash
export OPENAI_BASE_URL=http://localhost:11434/v1
export OPENAI_API_KEY=dummy
export OPENAI_CHAT_MODEL=llama3.2:3b
export OPENAI_TIMEOUT=120s
```

**`OPENAI_API_KEY`** must be non-empty; Ollama ignores the value, and the properties default is `dummy`. **`OPENAI_TIMEOUT`** defaults to **30s** in **`backend/src/main/resources/application.properties`**. Cold CPU inference often exceeds that. This compose stack already defaults the variable to **120s** when `.env` leaves it unset.

**Containers (root README Quick Start A).** Inside **dave-api**, `localhost` is the container, so `http://localhost:11434/v1` stays inside **dave-api**. Reach Ollama on the host by binding it beyond loopback. Add this line to the systemd drop-in from section 1 (or `export` it before `ollama serve`):

```ini
Environment="OLLAMA_HOST=0.0.0.0:11434"
```

```bash
export OLLAMA_HOST=0.0.0.0:11434
```

Traffic from the container arrives through the host gateway, which a **127.0.0.1** listener rejects. **`OLLAMA_HOST=0.0.0.0:11434`** listens on every interface, including other machines on the network. Restart `ollama` after the systemd change.

Point Compose at the host gateway. In **`.deploy/localhost/.env`**:

```bash
OPENAI_API_KEY=dummy
OPENAI_BASE_URL=http://host.containers.internal:11434/v1
OPENAI_CHAT_MODEL=llama3.2:3b
OPENAI_TIMEOUT=120s
```

`compose.yaml` does not set `extra_hosts`. Under the `dave-api` service, add host-gateway routing so that name resolves:

```yaml
extra_hosts:
  - "host.containers.internal:host-gateway"
```

Podman often injects **host.containers.internal** already. With Docker, use **host.docker.internal** and `extra_hosts: ["host.docker.internal:host-gateway"]`. Then `make -C .deploy/localhost up` as in [Run](#run).

### 4. Air-gapped / disconnected checklist

Finish these while the machine still has network access:

- Build the suite images (`make -C .deploy/localhost build`) so the **dave-db** base from `registry.redhat.io` and the Hummingbird bases from `registry.access.redhat.com` are cached locally.
- Resolve Maven and npm once. The backend image build runs `backend/mvnw`; the UI image build runs `npm install`. A host Quick Start B or C needs those caches on disk as well.
- `ollama pull` the tag you set in **`OPENAI_CHAT_MODEL`**. The embedding model is already inside the API image or the Maven artifact.

**`frontend/src/styles.scss`** includes a Font Awesome CDN `@import` (`https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css`). Icons still render offline from the bundled `@fortawesome/fontawesome-free` package (listed in `frontend/angular.json`). The browser logs a failed request for the CDN stylesheet.

After disconnecting, chat traffic stays on **`OPENAI_BASE_URL`**. Embedding calls stay in-process.
