# Teamread — common operations
# Run `make` or `make help` for targets.

NPM ?= npm
WRANGLER ?= npx wrangler

.PHONY: help install run local-deploy remote-deploy update-deps update-deps-check \
        build test typecheck setup local-setup remote-setup migrate-local migrate-remote

.DEFAULT_GOAL := help

help: ## List available targets
	@grep -E '^[a-zA-Z0-9_-]+:.*##' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*## "}; {printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2}'

install: ## Install npm dependencies
	$(NPM) install

run: ## Run local dev server (Vite + Workers runtime)
	$(NPM) run dev

local-deploy: install ## Bootstrap local D1, seed dev settings, and run
	@test -f .dev.vars || cp .dev.vars.example .dev.vars
	$(NPM) run db:migrate:local
	$(NPM) run dev:complete-setup
	$(NPM) run dev

remote-deploy: build ## Build, apply remote migrations, deploy to Cloudflare
	$(NPM) run deploy

build: ## Production build (Worker + static assets)
	$(NPM) run build

test: ## Run unit tests
	$(NPM) test

typecheck: ## TypeScript check
	$(NPM) run typecheck

setup: ## Provision Cloudflare D1/R2 and local migrations (first-time CLI bootstrap)
	$(NPM) run setup

local-setup: ## Seed local D1 with dev tenant settings (skip web wizard)
	$(NPM) run dev:complete-setup

remote-setup: ## Seed remote D1 with production tenant settings (skip web wizard)
	$(NPM) run remote:complete-setup

migrate-local: ## Apply D1 migrations to local database
	$(NPM) run db:migrate:local

migrate-remote: ## Apply D1 migrations to remote D1
	$(NPM) run db:migrate

update-deps: ## Update npm dependencies (semver ranges in package.json)
	$(NPM) update
	$(NPM) install

update-deps-check: ## Show outdated npm packages
	$(NPM) outdated || true

cf-typegen: ## Regenerate Worker binding types from wrangler.jsonc
	$(NPM) run cf-typegen
