# The Digital Assistance Verified Engine (D.A.V.E) Suite

![DAVE Chatbot Icon](image.png)

## 🚀 Introduction
Welcome to D.A.V.E., the Digital Assistance Verified Engine.

This project is a modern demonstration of how state agencies can deploy robust, contextually accurate AI services to serve the public. Forget the old, static FAQ pages—D.A.V.E. is a chatbot for government services, providing instant, reliable, and verified answers to citizen inquiries.

## 🧠 What is D.A.V.E.?
D.A.V.E. is a Retrieval-Augmented Generation (RAG) system delivered via Model-as-a-Service (MaaS), providing a contextual AI layer over public FAQ documents.

**Core Acronym: D.A.V.E.**

| Letter | Term | Function in the Project |
| :--- | :--- | :--- |
| **D** | **Digital** | The modern, cloud-native delivery of the service. |
| **A** | **Assistance** | The core purpose: acting as an always-on, instant helper for the public. |
| **V** | **Verified** | Ensures the RAG system only uses official source documents to ground its answers, guaranteeing high accuracy. |
| **E** | **Engine** | Represents the power of the integrated MaaS/OpenShift AI platform running the service. |


## 🏗️ Technical Architecture
The D.A.V.E. suite is a demonstration of Enterprise AI capabilities, specifically utilizing the following components:

| Component | Technology | Role in D.A.V.E. |
| :--- | :--- | :--- |
| **AI Platform** | Red Hat OpenShift AI | Provides the MLOps foundation for deployment, scaling, and management of the API. |
| **Model Delivery** | Model-as-a-Service (MaaS) | The LLM is consumed as a scalable service, minimizing latency and maximizing accessibility. |
| **Knowledge Core** | RAG (Retrieval-Augmented Generation) | Ensures the LLM's responses are accurate by retrieving context from agency documentation before generating the final answer. |

## ✨ Features

- **AI Chatbot**: Real-time AI assistance via WebSocket for child support questions.
- **RAG Integration**: Knowledge base powered by LangChain4j with sentiment analysis.

## 📦 Project Structure
The project is split into three distinct, deployable services:

**dave-api** (Backend)

- Role: The intelligence core. Handles all requests, manages the RAG pipeline (retrieval and context injection), and performs the model inference (MaaS) to generate the final, verified answer.
- Language: Quarkus Java microservice with AI chat via WebSocket (`backend/`).
- Container build: see [backend/README.md](backend/README.md).

**dave-ui** (Frontend)

- Role: The public-facing interface. A simple, modern web application that sends user questions to the dave-api and cleanly renders the synthesized answers.
- Language: Angular 20 single-page application (`frontend/`).
- Container build: see [frontend/README.md](frontend/README.md).

**dave-db** (Database)

- Role: The data plane for retrieval. Runs PostgreSQL with pgvector, hosts embedded document chunks for the RAG store, and supports PDF ingestion into the knowledge base.
- Stack: `database/root/` layers PostgreSQL config and ingest scripts into the image; `database/testdata/` holds sample PDFs for local ingest.
- Container build: see [database/README.md](database/README.md).

Cluster manifests for all three services live under **`.deploy/k8s/`** and are applied with **Kustomize** (see [Kubernetes / OpenShift deployment](#-kubernetes--openshift-deployment)).

```
.
├── frontend/                 # dave-ui — Angular chatbot
│   ├── src/
│   │   ├── app/
│   │   │   ├── components/   # chatbot, home
│   │   │   ├── services/     # WebSocket, config, chat state
│   │   │   ├── config/
│   │   │   └── pipes/
│   │   └── assets/
│   │       └── config.json   # local apiUrl (overridden on cluster via ConfigMap)
│   ├── Containerfile
│   ├── package.json
│   └── README.md             # container build + local UI
├── backend/                  # dave-api — Quarkus RAG API
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/io/dave/engine/   # rag, websocket, services
│   │   │   └── resources/
│   │   │       └── application.properties
│   │   └── test/
│   ├── knowledge-base/       # Easy RAG documents (filesystem)
│   ├── Containerfile
│   ├── pom.xml
│   ├── mvnw
│   └── README.md             # container build + local API
├── database/                 # dave-db — PostgreSQL + pgvector + PDF ingest
│   ├── root/                 # layered into the image at /
│   │   ├── opt/app-root/
│   │   │   ├── etc/          # postgresql-ingest.env
│   │   │   └── src/          # postgresql-cfg, ingest start hooks
│   │   └── usr/share/container-scripts/postgresql/
│   │       ├── ingest-common.sh
│   │       └── start/
│   ├── scripts/
│   │   └── debug-postgres.sh # optional local DB debug helper
│   ├── testdata/             # sample PDFs for local ingest
│   ├── Containerfile
│   └── README.md             # container build; points to cluster ingest docs
├── .deploy/
│   ├── localhost/            # laptop build, compose, and image cleanup
│   │   ├── Makefile          # build / push / compose (quay.io/ecwpz91)
│   │   ├── compose.yaml      # dave-db + dave-api + dave-ui
│   │   ├── .env.example      # copy to .env for compose secrets / model config
│   │   └── README.md
│   └── k8s/                  # OpenShift/K8s manifests (Kustomize)
│       ├── kustomization.yaml          # full suite entrypoint
│       ├── registry-pull-secret.yaml   # shared quayio pull secret (placeholder)
│       ├── database/         # Secret, PVCs, Service, Deployment
│       │   └── pvc-helper/   # optional ingest helper Pod + usage docs
│       ├── backend/          # Secret, Service, Route, Deployment
│       └── frontend/         # ConfigMap, Service, Route, Deployment
└── README.md
```


## ✅ Prerequisites

- **Node.js 22+** and **npm** — Angular frontend (`frontend/`).
- **Java 25** (JDK) — Quarkus backend (`backend/`). The repo includes **`./mvnw`**, so a separate Maven install is optional unless you prefer `mvn` over the wrapper.
- **Podman** or **Docker** — build and run service images locally. The **dave-db** image needs the pgvector RPM under `database/root/tmp/` (see [database/README.md](database/README.md)).
- **LLM API access** — the backend uses LangChain4j with an OpenAI-compatible HTTP API. Set **`OPENAI_API_KEY`** for real responses. Override **`OPENAI_BASE_URL`** (default `https://api.openai.com/v1`) and **`OPENAI_CHAT_MODEL`** (default `gpt-4o-mini`) when you use another host or model. Further tuning is in **`backend/src/main/resources/application.properties`**. In a disconnected or air-gapped environment, use a local OpenAI-compatible server such as Ollama; see **[`.deploy/localhost/README.md`](.deploy/localhost/README.md#disconnected--air-gapped-local-setup-ollama)**.

For cluster deploy: **`kubectl`** and/or **`oc`** (OpenShift CLI), logged into your cluster. Kustomize is built into recent `kubectl` / `oc` (`apply -k`).

## ⚙️ Quick Start

The UI talks to the API via **`frontend/src/assets/config.json`** (`apiUrl`, default `http://localhost:8081`). The API defaults to **`QUARKUS_DATASOURCE_ACTIVE=true`** and expects PostgreSQL on **`localhost:5432`** unless you change env or config.

All container images are tagged **`quay.io/ecwpz91/<service>:latest`** at build time (same names as the cluster Deployments)—no retag step.

### A. Full stack as containers (recommended on a laptop)

Requires Podman (or Docker) with Compose support. **dave-db** needs `podman login registry.redhat.io`.

```bash
cp .deploy/localhost/.env.example .deploy/localhost/.env   # set OPENAI_API_KEY
make -C .deploy/localhost build   # dave-db, dave-api (Maven + image), dave-ui
make -C .deploy/localhost up      # compose.yaml → ports 5432, 8081, 8080
```

Open **http://localhost:8080/** (UI). API health: **http://localhost:8081/health/ready**.

Useful targets (same `-C .deploy/localhost` prefix, or `cd .deploy/localhost` first): `make logs`, `make down`, `make clean` (stop stack + remove suite images), `make clean-images`, `make clean-all` (also drops DB volumes), `make push` (after `podman login quay.io`). See [`.deploy/localhost/README.md`](.deploy/localhost/README.md).

Override engine/registry if needed: `make -C .deploy/localhost build CONTAINER_ENGINE=docker` or `REGISTRY=quay.io/other TAG=dev`.

### B. Native local stack (API + UI + database)

1. **PostgreSQL + pgvector** — build and run **dave-db** (`make -C .deploy/localhost build-database`, or see [database/README.md](database/README.md)). Use the same **`POSTGRESQL_*`** values when starting the DB and when pointing the API at it.

2. **Align JDBC with your DB** — the example container uses user `dave`, database `dave`, and a password you set (e.g. `changeme`). Match the API to that database (the checked-in default URL uses database name **`davedb`**, so override when you use the **`dave`** database from the README example):

```bash
export QUARKUS_DATASOURCE_JDBC_URL=jdbc:postgresql://localhost:5432/dave
export QUARKUS_DATASOURCE_PASSWORD=changeme   # same as POSTGRESQL_PASSWORD for the container
export OPENAI_API_KEY=<your-api-key>
export OPENAI_BASE_URL=https://api.openai.com/v1   # optional; OpenAI-compatible base URL
export OPENAI_CHAT_MODEL=gpt-4o-mini             # optional; chat model id
cd backend
./mvnw quarkus:dev
```

The backend listens on **`http://localhost:8081`**.

3. **Frontend** — in another terminal:

```bash
cd frontend
npm install
npm start
```

The dev server serves the app at **`http://localhost:4200`**.

4. Open **`http://localhost:4200`** in a browser.

### C. API + UI without PostgreSQL (in-memory embeddings)

Useful when you only want to exercise the UI and filesystem-backed Easy RAG under `backend/knowledge-base/` without building **dave-db**. Turn off JDBC and select the in-memory embedding store (see `dave.rag.embedding-store` in `application.properties`):

```bash
export QUARKUS_DATASOURCE_ACTIVE=false
export DAVE_RAG_EMBEDDING_STORE=memory
export OPENAI_API_KEY=<your-api-key>
export OPENAI_BASE_URL=https://api.openai.com/v1   # optional
export OPENAI_CHAT_MODEL=gpt-4o-mini             # optional
cd backend
./mvnw quarkus:dev
```

Then start the frontend as in section B step 3. With **`DAVE_RAG_EMBEDDING_STORE=memory`**, the app uses an in-memory embedding store and does not initialize pgvector.

### D. Disconnected / local LLM mode (Ollama)

D.A.V.E. can run completely offline by pointing **`OPENAI_BASE_URL`** at a local Ollama instance (`http://localhost:11434/v1`). Installation, CPU configuration, and air-gapped steps are in **[`.deploy/localhost/README.md`](.deploy/localhost/README.md#disconnected--air-gapped-local-setup-ollama)**.

## ☸️ Kubernetes / OpenShift deployment

Manifests and Kustomize roots are under **`.deploy/k8s/`**. Routes use the OpenShift `Route` API (`route.openshift.io/v1`); use on OpenShift or an environment that provides that CRD.

### 1. Build and push images

From the repo root (images are already tagged for the Deployments):

```bash
make -C .deploy/localhost build
podman login quay.io
make -C .deploy/localhost push
```

Per-service details: [database/README.md](database/README.md) (`dave-db`), [backend/README.md](backend/README.md) (`dave-api`), [frontend/README.md](frontend/README.md) (`dave-ui`).

### 2. Namespace and registry pull secret

```bash
oc new-project dave --display-name="D.A.V.E., the Digital Assistance Verified Engine"
# or: kubectl create namespace dave
```

Apply the shared pull secret (placeholder only—replace with real registry credentials), then link it for image pulls:

```bash
oc apply -f .deploy/k8s/registry-pull-secret.yaml -n dave
oc secrets link default quayio --for=pull -n dave
```

Or create credentials without the example file:

```bash
oc create secret docker-registry quayio \
  --docker-server=quay.io --docker-username=<robot> --docker-password=<token> \
  -n dave
oc secrets link default quayio --for=pull -n dave
```

The Secret name **`quayio`** must match each Deployment’s `imagePullSecrets`.

### 3. Edit placeholders before apply

| File | What to set |
| :--- | :--- |
| `.deploy/k8s/database/secret.yaml` | `postgresql-password`, `postgresql-admin-password` |
| `.deploy/k8s/backend/secret.yaml` | AI / MaaS `api-key` |
| `.deploy/k8s/backend/deployment.yaml` | MaaS base URL, model name, CORS origins (UI Route), JDBC if needed |
| `.deploy/k8s/frontend/configmap.yaml` | Browser `apiUrl` (HTTPS API Route) |

Keep DB user/database name and backend `QUARKUS_DATASOURCE_*` aligned with `dave-db-service` in the same namespace.

### 4. Apply with Kustomize

Full suite:

```bash
kubectl apply -k .deploy/k8s -n dave
# or: oc apply -k .deploy/k8s -n dave
```

One service at a time (useful when bootstrapping):

```bash
kubectl apply -k .deploy/k8s/database -n dave
kubectl apply -k .deploy/k8s/backend -n dave
kubectl apply -k .deploy/k8s/frontend -n dave
```

`pvc-helper` is **not** in the default Kustomize stack. Use it only when copying ingest PDFs onto the PVC—see [`.deploy/k8s/database/pvc-helper/`](.deploy/k8s/database/pvc-helper/).

### 5. Verify

```bash
oc get pods,svc,route -n dave
oc get route dave-ui-route -n dave -o jsonpath='{.spec.host}{"\n"}'
```

Open the UI Route over HTTPS. Ensure the API Route host matches `apiUrl` in the frontend ConfigMap and is listed in backend CORS.

## 📚 Additional Resources

- [Angular CLI Documentation](https://angular.dev/tools/cli)
- [Quarkus Documentation](https://quarkus.io/guides/)
- [LangChain4j Documentation](https://docs.langchain4j.dev/)
- [Kustomize](https://kubectl.docs.kubernetes.io/references/kustomize/) — declarative overlay tool used via `kubectl apply -k` / `oc apply -k`
- [pgvector](https://github.com/pgvector/pgvector) — PostgreSQL extension for vector similarity search. **dave-db** includes this extension; the API stores embeddings via **`quarkus-langchain4j-pgvector`**.
- [PostgreSQL Documentation](https://www.postgresql.org/docs/current/)
