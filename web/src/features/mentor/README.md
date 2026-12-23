# `mentor`

Ducky Git Mentor — strict 4-step hint ladder (`guiding_question` -> `concept_name` -> `workflow_idea` -> `single_command`), shared typed RPC tool contracts, and offline-first `MentorPanel` UI.

## Status (Branch 10 — `feature/ducky-bridge`)
- Pure offline mentor engine in `lib/offline-mentor.ts` (never dumps full multi-command solutions).
- Typed RPC dispatcher in `lib/rpc-contracts.ts` aligned with `agent/src/ducky_agent/tools/contracts.py`.
- `MentorPanel` wired to `CommitGraph` (`highlightedRef`) and `GitTerminal` (`Tab` ghost-text suggestion).
- Tested in `__tests__/mentor.test.ts`; paired with 12-lab Python notes (`agent/src/ducky_agent/domain/labs.py`).
