# Git Tutor OS

An interactive, **100% Git-focused** learning environment (from basic commits to rebasing, cherry-picking, reflog, and conflict resolution) paired with an optional Ducky-style LiveKit voice mentor.

Zero DSA. Zero LeetCode. Just Git.

> **Current status:** Feature 1 (`feature/foundation-setup`) — foundation scaffold, Docker local-run config, and clean frontend/backend architectures. The Git engine, DAG visualizer, 12 labs, and LiveKit runtime are planned for subsequent feature branches. See [ARCHITECTURE.md](ARCHITECTURE.md) for details.

---

## Repository Layout

```text
git-tutor-os/
├── web/                    # Next.js App Router frontend (feature-based architecture)
├── agent/                  # Python LiveKit voice mentor (layered / clean architecture)
├── docker-compose.yml      # Local dev orchestration (web default, agent in `voice` profile)
├── .env.example            # Optional root Compose overrides
├── ARCHITECTURE.md         # Frontend, backend, Git Flow, and Docker design notes
└── README.md
```

---

## Quick Start with Docker

### Web-only offline mode (no LiveKit keys needed)

```bash
docker compose up --build web
```

Open `http://localhost:3000`. Healthcheck endpoint: `http://localhost:3000/api/health`.

### Web + LiveKit voice agent (`voice` profile)

```bash
# Optional: create local env files from the templates
cp web/.env.example web/.env.local
cp agent/.env.example agent/.env.local

docker compose --profile voice up --build
```

By default, `INSTALL_VOICE_DEPS=false` keeps the Feature 1 agent image lightweight and fast. Set `INSTALL_VOICE_DEPS=true` when you want Docker to install the optional `[voice]` LiveKit dependencies:

```bash
INSTALL_VOICE_DEPS=true docker compose --profile voice up --build
```

---

## Local Development (Without Docker)

### Frontend (`web/`)

Requires Node.js 22+ and `pnpm` (`corepack enable`).

```bash
cd web
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

### Backend (`agent/`)

Requires Python 3.12+. Standard `pip` works everywhere (`uv` is completely optional).

```bash
cd agent
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows PowerShell: .\.venv\Scripts\Activate.ps1

pip install -e .
# Optional when enabling LiveKit voice runtime:
# pip install -e ".[voice]"
```

Run foundation checks and tests (pure stdlib, no network or LiveKit keys required):

```bash
# Linux/macOS
PYTHONPATH=src python -m unittest discover -s tests -v
PYTHONPATH=src python -m ducky_agent.agent.worker --check

# Windows PowerShell
$env:PYTHONPATH="src"
python -m unittest discover -s tests -v
python -m ducky_agent.agent.worker --check
```

---

## Architecture & Workflow

See [ARCHITECTURE.md](ARCHITECTURE.md) for:

- Frontend feature-based architecture (`web/src/features/<feature>/`)
- Backend layered architecture (`agent/src/ducky_agent/{config,domain,services,tools,agent}/`)
- Git Flow plan (`main` -> `develop` -> one `feature/*` branch at a time)
- Production web Docker image build instructions
