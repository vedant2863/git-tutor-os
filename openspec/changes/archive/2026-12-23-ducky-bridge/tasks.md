# Tasks

## 1. Offline Mentor & Typed RPC Contracts (`web/src/features/mentor/`)

- [x] 1.1 Implement pure `lib/offline-mentor.ts` (4-step hint ladder, begging refusal, contextual state explain) and `lib/rpc-contracts.ts` (`dispatchMentorRpc`).
- [x] 1.2 Add `web/src/features/mentor/__tests__/mentor.test.ts` and verify all tests pass under Node v26.

## 2. Python Agent Lab Notes & Scenarios (`agent/`)

- [x] 2.1 Create `agent/src/ducky_agent/domain/labs.py` with all 12 `LabMentorNote` entries (all 8 phases, all 4 hint levels) and `agent/scenarios.yaml` with 5 simulated Git students.
- [x] 2.2 Add `agent/tests/test_labs.py` and verify all Python unit tests + `worker --check` pass.

## 3. MentorPanel UI & Final Workspace Integration

- [x] 3.1 Build `web/src/features/mentor/components/MentorPanel.tsx`, update `index.ts` and `README.md`, and wire `MentorPanel`, `highlightedRef`, and `Tab` ghost-text suggestion into `WorkspacePlayground.tsx`.
- [x] 3.2 Update `modules.ts` and `ARCHITECTURE.md`, run ALL `web/` and `agent/` tests + `openspec validate --all --strict`, and verify clean `git status`.

## Workflow follow-up

- Verify against specs, archive `ducky-bridge`, merge `feature/ducky-bridge` into `develop`, and optionally cut `release/v1.0.0`.
