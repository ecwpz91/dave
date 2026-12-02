# D.A.V.E. API (dave-api)

Quarkus Java microservice: RAG pipeline, WebSocket chat, and MaaS/OpenAI-compatible inference. For suite-wide local stack and Kubernetes deploy, see the [repository root README](../README.md).

## Prerequisites

- Java 25+ (JDK)
- Maven via `./mvnw` (or Maven 3.8+)
- Podman or Docker (container image builds)

## Development

```bash
./mvnw quarkus:dev
./mvnw clean package
./mvnw test
./mvnw package -Dnative
```

The API listens on **http://localhost:8081** (`quarkus.http.port` in `application.properties`).

## Container image

Package the Quarkus app, then build the image. From the **repo root** (preferred; runs Maven then the Containerfile):

```bash
make -C .deploy/localhost build-backend
# → quay.io/ecwpz91/dave-api:latest
```

Or from this directory:

```bash
./mvnw clean package -DskipTests
podman build -f Containerfile -t quay.io/ecwpz91/dave-api:latest .
```

Local run (Hummingbird `hi/openjdk:25`, USER 65532; OpenShift-compatible).
Uses the standard hardened image rather than `:25-runtime` because the in-process
ONNX embedding model needs `libstdc++`.

```bash
podman run -i --rm --name dave-api -p 8081:8081 \
  -e OPENAI_BASE_URL=https://api.openai.com/v1 \
  -e OPENAI_API_KEY=dummy \
  -e OPENAI_CHAT_MODEL=gpt-4o-mini \
  quay.io/ecwpz91/dave-api:latest
```

Health: **http://localhost:8081/health/ready**

Push (image name already matches `.deploy/k8s/backend/deployment.yaml`):

```bash
make -C .deploy/localhost push-backend
# or: podman push quay.io/ecwpz91/dave-api:latest
```

Cluster manifests live under **`.deploy/k8s/backend/`** (applied via Kustomize from the repo root).

## Configuration

### AI model

Set via env or `src/main/resources/application.properties`:

- `quarkus.langchain4j.openai.api-key` / `OPENAI_API_KEY`
- `quarkus.langchain4j.openai.base-url` / `OPENAI_BASE_URL` (include `/v1`)
- `quarkus.langchain4j.openai.chat-model.model-name` / `OPENAI_CHAT_MODEL`

Optional: temperature, max tokens, timeout (see `application.properties`).

Also: CORS, WebSocket ping, RAG knowledge-base path, logging.

## Integration points

- **WebSocket**: `ws://localhost:8081/api/chat/ws`
- **Health**: `GET /health`
