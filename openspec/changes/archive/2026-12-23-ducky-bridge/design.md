# Design

## Context

See `proposal.md` for motivation and scope. `web/` already exposes `CommitGraph` (`highlightedRef`), `GitTerminal` (`suggestion` + `Tab` accept), `ALL_LABS` (12 labs with `hintLadder`), and `agent/` already defines `LabMentorNote`, `HintLevel`, `HintLadder`, and `GitTutorTools` RPC contracts.

## Goals / Non-Goals

**Goals:**
- Keep `mentor/lib/{offline-mentor,rpc-contracts}.ts` 100% pure TypeScript with Node v26 unit tests.
- Keep `agent/src/ducky_agent/domain/labs.py` 100% pure Python stdlib so `agent/` tests stay dependency-free.
- Wire `MentorPanel` into `WorkspacePlayground.tsx` cleanly so Ducky highlights the active commit/conflict in `CommitGraph` and feeds step-4 ghost text right into `GitTerminal`.

**Non-Goals:**
- No LiveKit Cloud keys needed to run the workspace or test suite.
- No audio streaming inside Node unit tests.

## Decisions

1. **Unified RPC contract across offline and voice modes:**
   - Offline mentor emits the exact same 4 tool names (`highlight_commit`, `suggest_command`, `run_checks`, `open_lab`) declared in `agent/src/ducky_agent/tools/contracts.py`.
2. **Idempotent 12-lab registry sync:**
   - `agent/src/ducky_agent/domain/labs.py` matches the exact 12 `lab_id` strings from `web/src/features/labs/lib/phases/*.ts`.

## Risks / Trade-offs

- **Risk:** Adding `MentorPanel` crowds narrow screens → **Mitigation:** Render as a toggleable side/drawer card cleanly stacked on mobile and balanced on wide desktop (`xl`).
