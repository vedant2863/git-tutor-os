# Tasks

## 1. Phase 5–8 Labs Catalog

- [x] 1.1 Create `web/src/features/labs/lib/phases/phase-5-8.ts` with 6 labs covering Phases 5, 6, 7 (x2), and 8 (x2 — incl. protected PR/fork and release/hotfix workflows), and register them in `lib/catalog.ts`.
- [x] 1.2 Add `web/src/features/labs/__tests__/labs-5-8.test.ts` verifying every Phase 5–8 lab fails initially and passes via real commands.

## 2. Progress Persistence Feature (`web/src/features/progress/`)

- [x] 2.1 Implement pure `lib/store.ts` (reducers, streak calculation, safe JSON serialization) and safe browser helper `lib/browser.ts` + `__tests__/progress.test.ts`.
- [x] 2.2 Update `web/src/features/progress/index.ts` and `README.md`.

## 3. Workspace Integration & Docs

- [x] 3.1 Add completion badges to `LabSidebar.tsx` and wire `progress` + toggleable `ReleasesCiPanel` into `WorkspacePlayground.tsx`.
- [x] 3.2 Update `modules.ts`, `ARCHITECTURE.md`, and run all Node test suites + `openspec validate --all --strict`.

## Workflow follow-up

- Verify against specs, archive `labs-phases-5-8`, and merge `feature/labs-phases-5-8` into `develop` when approved.
