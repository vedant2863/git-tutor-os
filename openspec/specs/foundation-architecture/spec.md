# foundation-architecture Specification

## Purpose
Establishes the repository layout, architectural boundaries, local Docker runtime, and Git-only domain guardrails for Git Tutor OS.

## Requirements

### Requirement: Git-Only Domain Scope
The repository SHALL focus exclusively on Git learning (Phases 1–8) and mentoring workflows without DSA, LeetCode, or algorithm problem content.

#### Scenario: Scope audit on feature branches
- **WHEN** a feature branch is verified before committing
- **THEN** no DSA, LeetCode, or JavaScript algorithm problem code or data exists in `web/`, `agent/`, or `openspec/`

### Requirement: Feature-Based Frontend Boundaries
The Next.js App Router frontend under `web/src/` SHALL organize domain functionality into vertical slices under `web/src/features/<feature>/`, shared utilities under `web/src/shared/`, and keep `web/src/app/` focused on routing and API endpoints.

#### Scenario: Importing across frontend modules
- **WHEN** code outside a feature consumes that feature
- **THEN** it imports from the feature's barrel export (`@/features/<feature>`) rather than internal files

#### Scenario: Docker healthcheck route
- **WHEN** a client requests `GET /api/health`
- **THEN** the web app responds with HTTP 200 JSON `{ status: "ok", service: "git-tutor-os-web", mode: "foundation" }`

### Requirement: Layered Backend Architecture
The Python voice mentor package under `agent/src/ducky_agent/` SHALL separate `config/`, `domain/`, `services/`, `tools/`, and `agent/`, keeping `config/`, `domain/`, and `services/` free of LiveKit SDK imports.

#### Scenario: Running backend unit tests without voice extras
- **WHEN** `python -m unittest discover -s tests -v` runs in `agent/` with `PYTHONPATH=src` and no LiveKit package installed
- **THEN** all domain, settings, hint-ladder, and service policy tests pass using Python stdlib only

#### Scenario: Running worker preflight check
- **WHEN** `python -m ducky_agent.agent.worker --check` runs without LiveKit credentials
- **THEN** it exits with status 0 and reports missing optional dependencies and env vars clearly

### Requirement: Profile-Gated Docker Local Run
`docker-compose.yml` SHALL run the offline web application by default and gate the LiveKit voice agent behind the `voice` Compose profile so learners can run locally without LiveKit credentials.

#### Scenario: Starting offline web mode
- **WHEN** a learner runs `docker compose up --build web` without `.env.local` files
- **THEN** `web` starts on port 3000 with hot reload and a `/api/health` healthcheck

#### Scenario: Running production web runner as non-root
- **WHEN** the `web/Dockerfile` `runner` stage starts
- **THEN** it invokes `./node_modules/.bin/next start --hostname 0.0.0.0 --port 3000` directly as non-root `nextjs` without accessing root's Corepack cache
