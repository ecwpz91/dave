# D.A.V.E. UI (dave-ui)

Angular 20 chatbot UI (Node.js 22+). Talks to the API via `src/assets/config.json` (`apiUrl`). For suite-wide local stack and Kubernetes deploy, see the [repository root README](../README.md).

## Prerequisites

- Node.js 22+ and npm
- Podman or Docker (container image builds)

## Development

```bash
npm install
npm start          # http://localhost:4200
npm run build
npm test
npm run watch
```

Default `apiUrl` for local dev is `http://localhost:8081`.

## Container image

Multi-stage Hummingbird build (`hi/nodejs:22.23.1-builder` → `hi/nginx:latest`).
The default `hi/nodejs:22.23.1` image is too minimal for `ng build` (SIGSEGV); use the `-builder` tag.

From the **repo root** (preferred):

```bash
make -C .deploy/localhost build-frontend
# → quay.io/ecwpz91/dave-ui:latest
```

Or from this directory:

```bash
podman build -f Containerfile -t quay.io/ecwpz91/dave-ui:latest .
```

Local run (USER 65532, port 8080):

```bash
podman run -i --rm --name dave-ui -p 8080:8080 quay.io/ecwpz91/dave-ui:latest
```

App: **http://localhost:8080/**

On the cluster, `apiUrl` comes from the ConfigMap mounted as `assets/config.json` (`.deploy/k8s/frontend/configmap.yaml`), not from env at runtime.

Push (image name already matches `.deploy/k8s/frontend/deployment.yaml`):

```bash
make -C .deploy/localhost push-frontend
# or: podman push quay.io/ecwpz91/dave-ui:latest
```

Cluster manifests live under **`.deploy/k8s/frontend/`** (applied via Kustomize from the repo root).
