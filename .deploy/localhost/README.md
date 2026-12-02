# Local container stack

Build, push, and run the D.A.V.E. suite on a laptop with Podman or Docker Compose. Images are tagged `quay.io/ecwpz91/dave-{db,api,ui}:latest` — the same names the cluster Deployments use.

Cluster manifests stay under [`.deploy/k8s/`](../k8s/). Per-service image details: [database/README.md](../../database/README.md), [backend/README.md](../../backend/README.md), [frontend/README.md](../../frontend/README.md).

## Layout

| File | Role |
| :--- | :--- |
| `Makefile` | Build, push, compose, and image cleanup. Paths are anchored to the repo root. |
| `compose.yaml` | `dave-db`, `dave-api`, and `dave-ui` on ports **5432**, **8081**, and **8080**. |
| `.env.example` | Copy to `.env` in this directory (gitignored). Compose reads it from here. |

`compose.yaml` bind-mounts `database/testdata/` into the database container for local PDF ingest.

## Prerequisites

- Podman or Docker with Compose (`CONTAINER_ENGINE=docker` if you are not using Podman).
- `podman login registry.redhat.io` before building **dave-db** (RHEL PostgreSQL base image).
- Java 25 for the backend package step. The repo includes `backend/mvnw`.
- An OpenAI-compatible API key in `.env` for real chat responses.

## Run

From the **repo root**:

```bash
cp .deploy/localhost/.env.example .deploy/localhost/.env   # set OPENAI_API_KEY
make -C .deploy/localhost build
make -C .deploy/localhost up
```

Or from **this directory**:

```bash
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
