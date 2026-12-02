# D.A.V.E. suite — container builds, local compose, and image cleanup.
# Images are tagged for quay.io/ecwpz91 so local and cluster names stay identical.
#
# Paths are anchored to this file so both of these work:
#   make -C .deploy/localhost build
#   make -f .deploy/localhost/Makefile build

THIS_MAKEFILE  := $(abspath $(lastword $(MAKEFILE_LIST)))
DEPLOY_DIR     := $(dir $(THIS_MAKEFILE))
REPO_ROOT      := $(abspath $(DEPLOY_DIR)/../..)

REGISTRY        ?= quay.io/ecwpz91
TAG             ?= latest
CONTAINER_ENGINE ?= podman

UI_IMAGE        := $(REGISTRY)/dave-ui:$(TAG)
API_IMAGE       := $(REGISTRY)/dave-api:$(TAG)
DB_IMAGE        := $(REGISTRY)/dave-db:$(TAG)

COMPOSE_FILE    ?= $(DEPLOY_DIR)compose.yaml
COMPOSE         := $(CONTAINER_ENGINE) compose -f $(COMPOSE_FILE) --project-directory $(DEPLOY_DIR)

.DEFAULT_GOAL := help

.PHONY: help build build-frontend build-backend build-database \
	package-backend push push-frontend push-backend push-database \
	up down restart logs ps \
	clean clean-images clean-volumes clean-all

help: ## Show this help
	@printf 'D.A.V.E. container targets (engine=$(CONTAINER_ENGINE), registry=$(REGISTRY))\n\n'
	@awk 'BEGIN {FS = ":.*## "}; /^[a-zA-Z0-9_-]+:.*## / {printf "  %-18s %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@printf '\nImages:\n  %s\n  %s\n  %s\n' '$(UI_IMAGE)' '$(API_IMAGE)' '$(DB_IMAGE)'
	@printf '\nAfter `make up`:\n  UI   http://localhost:8080/\n  API  http://localhost:8081/health/ready\n'

##@ Build

build: build-database build-backend build-frontend ## Build all service images

build-frontend: ## Build dave-ui image
	$(CONTAINER_ENGINE) build -f $(REPO_ROOT)/frontend/Containerfile -t $(UI_IMAGE) $(REPO_ROOT)/frontend

package-backend: ## Package Quarkus app (required before build-backend)
	cd $(REPO_ROOT)/backend && ./mvnw -B clean package -DskipTests

build-backend: package-backend ## Package and build dave-api image
	$(CONTAINER_ENGINE) build -f $(REPO_ROOT)/backend/Containerfile -t $(API_IMAGE) $(REPO_ROOT)/backend

build-database: ## Build dave-db image (needs registry.redhat.io login)
	$(CONTAINER_ENGINE) build -f $(REPO_ROOT)/database/Containerfile -t $(DB_IMAGE) $(REPO_ROOT)/database

##@ Registry

push: push-database push-backend push-frontend ## Push all images to the registry

push-frontend: ## Push dave-ui
	$(CONTAINER_ENGINE) push $(UI_IMAGE)

push-backend: ## Push dave-api
	$(CONTAINER_ENGINE) push $(API_IMAGE)

push-database: ## Push dave-db
	$(CONTAINER_ENGINE) push $(DB_IMAGE)

##@ Local stack (compose)

up: ## Start the stack (UI at http://localhost:8080/)
	$(COMPOSE) up -d
	@printf '\nD.A.V.E. is up.\n  UI   http://localhost:8080/\n  API  http://localhost:8081/health/ready\n'

down: ## Stop the local container stack
	$(COMPOSE) down

restart: down up ## Restart the local container stack

logs: ## Follow compose logs
	$(COMPOSE) logs -f

ps: ## Show compose service status
	$(COMPOSE) ps

##@ Cleanup

clean: down ## Stop compose and remove suite images
	@$(MAKE) clean-images

clean-images: ## Remove dave-ui / dave-api / dave-db images from the local store
	@for image in $(UI_IMAGE) $(API_IMAGE) $(DB_IMAGE); do \
		if $(CONTAINER_ENGINE) image exists "$$image" 2>/dev/null \
			|| $(CONTAINER_ENGINE) image inspect "$$image" >/dev/null 2>&1; then \
			echo "Removing $$image"; \
			$(CONTAINER_ENGINE) rmi -f "$$image" || true; \
		else \
			echo "Skip (not present): $$image"; \
		fi; \
	done

clean-volumes: ## Stop compose and delete named volumes (DB data)
	$(COMPOSE) down -v

clean-all: clean-volumes clean-images ## Remove stack, volumes, and suite images
