# Proposal

## Why

With Phases 1–4 labs and the `releases-ci` simulator already in place, learners need **Phases 5–8** hands-on labs — including tags & SemVer, GitHub Releases & Render CI/CD workflows, advanced Git commands (`cherry-pick`, `revert` vs `reset`, `stash`, `clean`, `.gitignore`, hooks, submodules, `bisect`, `fsck`), and **real-world team workflows** (feature branch, GitHub Flow, release branch, hotfix, fork & `upstream`, concurrent devs/conflicts, and PRs with branch protection) — plus local progress persistence (`web/src/features/progress/`).

## What Changes

- **Phase 5–8 Labs (`web/src/features/labs/lib/phases/phase-5-8.ts`):**
  - **Lab 5.1 (Phase 5):** Annotated tags, SemVer (`v1.0.0` -> `v1.1.0`), `push --tags`
  - **Lab 6.1 (Phase 6):** Tag -> `.github/workflows/ci.yml` + `render.yaml` release readiness
  - **Lab 7.1 (Phase 7):** `cherry-pick`, `revert` vs `reset`, `stash`, `clean -fd`, `.gitignore`
  - **Lab 7.2 (Phase 7):** `bisect` bug hunt + `submodule` + `fsck` inspection
  - **Lab 8.1 (Phase 8):** Protected `main` + feature branch PR workflow + `upstream` fork sync
  - **Lab 8.2 (Phase 8):** Release branch (`release/1.2.0`) & `hotfix` backport workflow
- **Progress Persistence (`web/src/features/progress/`):**
  - Pure `lib/store.ts` (`createEmptyProgress`, `recordLabCompletion`, `recordAttempt`, `serializeProgress`, `deserializeProgress`) + `localStorage` adapter + streak counter + unit tests.
- **Workspace Integration (`WorkspacePlayground.tsx`):**
  - Toggleable `ReleasesCiPanel` right inside the workspace for Phase 5–6 practice.
  - Persistent completion badges in `LabSidebar` powered by `progress/`.

### Out of Scope
- No LiveKit WebRTC voice bridge, Python agent notes, or offline Ducky chat panel yet (Branch 10: `feature/ducky-bridge`).

## Capabilities

### New Capabilities
- `progress`: Pure local progress, attempt count, hint-level, and study-streak persistence.

### Modified Capabilities
- `labs`: Expands catalog to cover all 8 phases of the Git learning roadmap (12 labs total).

## Impact

- `web/src/features/labs/lib/phases/phase-5-8.ts`
- `web/src/features/labs/lib/catalog.ts`
- `web/src/features/labs/components/LabSidebar.tsx`
- `web/src/features/labs/__tests__/labs-5-8.test.ts`
- `web/src/features/progress/**`
- `web/src/shared/components/WorkspacePlayground.tsx`
- `web/src/shared/lib/modules.ts`
- `ARCHITECTURE.md`
- Roadmap phases served: **Phases 5, 6, 7, and 8 (complete 8-phase roadmap)**.
