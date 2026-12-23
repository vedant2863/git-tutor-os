# Git Tutor OS — `v1.0.0`

An interactive, **100% Git-focused** learning environment covering an **8-phase Git roadmap** (fundamentals through team workflows, GitHub Releases, and Render deployment/rollback simulations), paired with **Ducky** — a calm 4-step hint-ladder mentor (offline by default, optional LiveKit voice).

Zero DSA. Zero LeetCode. Just Git.

---

## What's Inside (`v1.0.0`)

- **Interactive Git Engine (`web/src/features/git-engine/`):** pure, immutable in-browser virtual repo covering setup, staging, branching, annotated vs. lightweight tags, `merge` (ff, 3-way, `--no-ff`, content & `add/add` conflicts), `rebase` (`--continue`, `--skip`, `--abort`, `--onto`, interactive todo actions), `cherry-pick`, `revert`, `reset` (`--soft`/`--mixed`/`--hard`), `stash`, `reflog`, `bisect`, `worktree` (incl. `prune`), `clean`, `.gitignore`/`check-ignore`, declarative hooks, `submodule`, `gc`/`fsck`, remotes (`origin`/`upstream`), tag sync, and `protectedBranches`.
- **Live SVG Commit DAG (`web/src/features/dag-graph/`):** topological lane layout, curved Bezier edges, dashed orphan/reflog commits, branch/remote/tag/worktree/bisect badges, mentor highlight pulse, and commit details inspector.
- **Terminal & 3-Zone Inspector (`terminal/`, `workspace-inspector/`):** mode-aware prompt (`(REBASING)`, `(MERGING)`, `(BISECTING)`), history (`↑`/`↓`), `Ctrl+L`, **`Tab` ghost-text suggestions**, Working Dir / Staging / `HEAD` visualizer, and inline conflict marker resolver.
- **Complete 8-Phase Curriculum (`web/src/features/labs/`):** **12 labs**, opening directly on your active paused rebase conflict in **`rebase-demo.txt`** (Phase 4) while Phases 1–3 are marked *Covered / Mostly covered*.
- **Releases & Render CI/CD (`web/src/features/releases-ci/`):** SemVer calculator (`v1.0.0 -> v1.1.0 -> v1.1.1 -> v2.0.0`), tag-to-GitHub Release changelog generator, simulated GitHub Actions pipeline, and Render `development`/`production` deploy & rollback.
- **Progress Persistence (`web/src/features/progress/`):** local-first completion badges, attempts, max hint level, and daily study streak.
- **Ducky Mentor (`web/src/features/mentor/` + `agent/`):** strict 4-step hint ladder (`guiding_question` -> `concept_name` -> `workflow_idea` -> `single_command`), never dumps full solutions, typed RPC tool contracts, **12-lab Python private notes**, and **5 simulated scenarios**.
- **Specs & Design System:** OpenSpec living specs in `openspec/specs/` (`9/9` passing) and Impeccable docs in `PRODUCT.md` + `DESIGN.md`.

---

## Quick Start with Docker

```powershell
# Offline web mode (no LiveKit keys needed):
docker compose up --build web

# Full stack with optional LiveKit voice agent:
docker compose --profile voice up --build
```

Open `http://localhost:3000`. Healthcheck: `http://localhost:3000/api/health`.

---

## Run Tests Locally

```powershell
# Frontend pure unit tests (55 tests across 12 suites):
cd web
node --test --experimental-strip-types src/features/git-engine/__tests__/*.test.ts src/features/dag-graph/__tests__/*.test.ts src/features/terminal/__tests__/*.test.ts src/features/workspace-inspector/__tests__/*.test.ts src/features/labs/__tests__/*.test.ts src/features/releases-ci/__tests__/*.test.ts src/features/progress/__tests__/*.test.ts src/features/mentor/__tests__/*.test.ts

# Backend Python stdlib tests (22 tests) + preflight check:
cd ..\agent
$env:PYTHONPATH="src"
python -m unittest discover -s tests -v
python -m ducky_agent.agent.worker --check

# OpenSpec strict validation (9 living specs):
cd ..
openspec validate --all --strict
```

---

## Architecture & Git Flow

See [ARCHITECTURE.md](ARCHITECTURE.md), [PRODUCT.md](PRODUCT.md), and [DESIGN.md](DESIGN.md). All 10 Git Flow feature branches were built one at a time, OpenSpec-validated, archived, merged into `develop`, and released via `release/v1.0.0` -> `main` (`v1.0.0`).
