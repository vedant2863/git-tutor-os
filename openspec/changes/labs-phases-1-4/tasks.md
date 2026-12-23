# Tasks

## 1. Lab Contracts & Pure Evaluator

- [x] 1.1 Update `web/src/features/labs/types.ts` with `RoadmapPhase`, `RoadmapStatus`, `LabHintLadder`, `LabEvaluationSummary`, and extended `GitLabDefinition`.
- [x] 1.2 Implement `web/src/features/labs/lib/evaluator.ts` (`evaluateLab`) returning structured pass/fail counts and results.

## 2. Phase 1–4 Lab Catalog

- [x] 2.1 Create `web/src/features/labs/lib/phases/phase-1-3.ts` with Labs 1.1 (Fundamentals), 2.1 (Branching/Remotes/Merge), and 3.1 (Worktrees + `prune`).
- [x] 2.2 Create `web/src/features/labs/lib/phases/phase-4.ts` with Labs 4.1 (**active paused rebase conflict in `rebase-demo.txt`**), 4.2 (`add/add` conflict resolution), and 4.3 (interactive squash + `reflog` recovery), plus `lib/catalog.ts`.
- [x] 2.3 Add `web/src/features/labs/__tests__/labs.test.ts` verifying every lab fails initially and passes when solved via real commands.

## 3. LabSidebar UI & Workspace Wiring

- [x] 3.1 Build `web/src/features/labs/components/LabSidebar.tsx` and update `index.ts` and `README.md`.
- [x] 3.2 Mount `LabSidebar` in `WorkspacePlayground.tsx` defaulting to Lab 4.1 (`rebase-demo.txt`), update `modules.ts` and `ARCHITECTURE.md`, and run all tests + `openspec validate --all --strict`.

## Workflow follow-up

- Verify against specs, archive `labs-phases-1-4`, and merge `feature/labs-phases-1-4` into `develop` when approved.
