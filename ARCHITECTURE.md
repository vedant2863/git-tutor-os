# Git Tutor OS — Architecture

Git Tutor OS is a 100% Git-focused interactive learning environment (Basic -> Intermediate -> Advanced) paired with an optional Ducky-style LiveKit voice mentor. There is zero DSA or LeetCode content in the repository.

This document defines the architecture established in **Feature 1 (`feature/foundation-setup`)**.

---

## Frontend Architecture (`web/`)

The Next.js App Router frontend uses a **feature-based folder architecture**:

```text
web/src/
├── app/                         # Thin Next.js routing layer & API routes (e.g. /api/health)
├── shared/                      # Cross-feature UI primitives, utilities, and shared types
│   ├── components/
│   ├── lib/
│   ├── types/
│   └── index.ts
└── features/                    # Self-contained vertical domain slices
    ├── git-engine/              # Virtual in-browser Git engine & command parser
    ├── dag-graph/               # Live SVG commit DAG visualizer
    ├── labs/                    # 12 progressive Basic -> Advanced Git labs & checks
    ├── terminal/                # Interactive Git terminal with ghost-text suggestions
    ├── workspace-inspector/     # 3-zone Working Dir / Staging / HEAD + conflict editor
    ├── mentor/                  # LiveKit voice bridge + offline 4-step hint-ladder mentor
    └── progress/                # Local progress persistence & streak tracking
```

Each feature follows the same convention:

```text
features/<feature>/
├── components/                  # Feature-scoped React components (added when implemented)
├── hooks/                       # Feature-scoped React hooks (added when implemented)
├── lib/                         # Pure logic, state, and adapters (added when implemented)
├── types.ts                     # Public domain types for the feature
├── index.ts                     # Barrel export — the only import boundary for other layers
└── README.md                    # Scope and future feature branch note
```

### Why feature-based architecture on the frontend?

Git Tutor OS has **7 independent UI and simulation features** that evolve on separate feature branches. Grouping code by feature rather than dumping everything into global `components/`, `hooks/`, and `lib/` directories gives us:

- **Clear ownership and boundaries**: Consumers import from `@/features/<name>` instead of reaching into internal files.
- **Incremental delivery**: Each future feature branch modifies primarily one feature folder plus thin wiring in `app/`.
- **Low cognitive load**: Everything related to a capability (UI, hooks, logic, types) lives together and can be tested or replaced cleanly.
- **Thin routing layer**: `web/src/app/` stays focused on layouts, pages, and HTTP routes such as `/api/health`.

---

## Backend Architecture (`agent/`)

The Python LiveKit voice mentor backend (`ducky_agent`) uses a **Layered / Clean Architecture** under a standard `src` layout:

```text
agent/
├── pyproject.toml               # Works with both standard pip and uv; LiveKit in [voice] extra
├── tests/                       # Pure stdlib unittest suite (no network deps required)
└── src/ducky_agent/
    ├── config/                  # Environment loading & frozen AgentSettings
    ├── domain/                  # Pure Git tutoring models & 4-step HintLadder state machine
    ├── services/                # Pure application logic (RepoSnapshot -> context, idle policy)
    ├── tools/                   # Typed RPC contracts (highlight_commit, suggest_command, etc.)
    └── agent/                   # LiveKit worker runtime & CLI entrypoint
```

### Why layered architecture instead of feature-monolith folders?

Unlike the browser app, the voice mentor is a **real-time stateful LiveKit agent** built around one cohesive conversation loop. Splitting it into heavy feature-monolith folders would scatter a single turn pipeline across duplicated directories. A layered architecture is a better fit because:

- **Zero framework coupling in core logic**: `config/`, `domain/`, and `services/` use pure Python stdlib and know nothing about LiveKit.
- **Deterministic testing**: The hint ladder, repo context formatter, and idle nudge policy run under `python -m unittest` with zero external dependencies or API keys.
- **Isolated RPC boundary**: `tools/` holds strict typed contracts for future browser actions (`highlight_commit`, `suggest_command`, `run_checks`, `open_lab`).
- **Replaceable runtime edge**: LiveKit SDK imports and audio/LLM wiring stay confined to `agent/`, so Feature 1 runs cleanly even when optional `[voice]` dependencies are not installed.

---

## Git Flow Plan

Repository branches follow a lightweight Git Flow with **one `feature/*` branch at a time**:

```text
main        <- stable releases
  └── develop   <- integration branch
        └── feature/<name>   <- one active feature branch at a time
```

| Order | Branch | Status | Scope |
| --- | --- | --- | --- |
| 1 | `feature/foundation-setup` | Merged into develop (`2d33ab6`) | Repo hygiene, Docker local run, `web/` feature-based scaffold, `agent/` layered scaffold, docs |
| 2 | `feature/git-engine` | Merged into develop (`dbbba13`) | In-browser virtual Git repository, object model, command parser, `RepoSnapshot`, 19 unit tests |
| 3 | `feature/specs-and-design` | Merged into develop (`6c102e5`) | OpenSpec init + baseline specs + `engine-roadmap-gaps` change, Impeccable `PRODUCT.md` + `config.json` |
| 4 | `feature/engine-roadmap-gaps` | Merged into develop (`d48ed42`) | Split `history.ts` + Phase 3/4/5/7/8 engine gaps (`rebase --skip`, `add/add`, tags, `clean`, `.gitignore`, hooks, submodules, `gc`/`fsck`, branch protection) |
| 5 | `feature/dag-graph` | Merged into develop (`ecacf74`) | Live SVG commit DAG visualizer + Impeccable `DESIGN.md` & visual audit |
| 6 | `feature/workspace-terminal` | Merged into develop (`d4fbfae`) | Interactive terminal + ghost-text Tab + 3-zone inspector + conflict editor |
| 7 | `feature/labs-phases-1-4` | Merged into develop (`0ea13ed`) | Labs for Phases 1–4 incl. active paused rebase conflict in `rebase-demo.txt` |
| 8 | `feature/releases-ci` | Merged into develop (`602b8ab`) | Phase 5 SemVer + Phase 6 GitHub Releases, Actions CI & Render deploy/rollback simulator |
| 9 | `feature/labs-phases-5-8` | Merged into develop (`9b95611`) | Labs for Phases 5–8 incl. all 8 real-world team workflows + progress persistence |
| 10 | `feature/ducky-bridge` | Merged into develop (`599567f`) | Offline 4-step hint ladder + LiveKit voice bridge + Python agent notes & scenarios |

### OpenSpec & Impeccable Per-Branch Gates

- **OpenSpec (`openspec/`):** Each feature branch maps 1:1 to one OpenSpec change following `propose -> apply -> verify -> archive`. Baseline living specs live in `openspec/specs/` (`foundation-architecture`, `git-engine`, `roadmap`).
- **Impeccable (`PRODUCT.md`, `.impeccable/config.json`):** Configured for `code-first` (`"buildPath": "code"`). `DESIGN.md` is authored on `feature/dag-graph` (Branch 5), and every UI branch (5–10) runs Impeccable visual audit/polish checks before merging into `develop`.

---

## Docker Local Run

Docker Compose separates the offline web app from the optional LiveKit voice agent using Compose **profiles**.

### 1. Web-only offline mode (default — no LiveKit keys required)

```bash
docker compose up --build web
```

- Builds `web/Dockerfile` target `dev` (multi-stage: `base`, `deps`, `dev`, `builder`, `runner`).
- Bind-mounts `./web` for hot reload with isolated named volumes for `node_modules` and `.next`.
- Exposes `http://localhost:3000` with a healthcheck against `GET /api/health`.
- `web/.env.local` is optional (`required: false`).

### 2. Full mode with LiveKit voice agent (`voice` profile)

```bash
# Optionally copy env templates first:
# cp web/.env.example web/.env.local
# cp agent/.env.example agent/.env.local

docker compose --profile voice up --build
```

- Starts `web`, waits until `/api/health` is healthy, then starts `agent`.
- Runs `python -m ducky_agent.agent.worker dev` inside `agent/Dockerfile`.
- `agent/.env.local` is optional (`required: false`).
- In Feature 1, `INSTALL_VOICE_DEPS` defaults to `false` so builds stay lightweight and fast. To install the optional `[voice]` LiveKit dependencies during the image build:

  ```bash
  INSTALL_VOICE_DEPS=true docker compose --profile voice up --build
  ```

### 3. Production web runner image

To build and verify the production `runner` stage directly (built with `pnpm build`, runs `next start` as a non-root user):

```bash
docker build --target runner -t git-tutor-os-web:prod ./web
docker run --rm -p 3000:3000 git-tutor-os-web:prod
```

---

## Package Management Note

- Frontend uses `pnpm` (enabled via Corepack in `web/Dockerfile`).
- Backend uses standard `pyproject.toml` with optional `[voice]` extras. **Standard `pip` works everywhere**; `uv` is completely optional.
