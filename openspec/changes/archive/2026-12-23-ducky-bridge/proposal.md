# Proposal

## Why

The complete 8-phase Git curriculum, live DAG graph, terminal, 3-zone inspector, conflict editor, Releases & Render CI/CD simulator, and progress tracker are now in place. The final branch connects **Ducky**, the 4-step hint-ladder mentor — working immediately in **offline mode** (with zero API keys) and carrying typed RPC contracts and Python agent notes/scenarios ready for LiveKit voice when credentials are configured.

## What Changes

- **Frontend Mentor (`web/src/features/mentor/`):**
  - Pure `lib/offline-mentor.ts`: strict 4-step hint ladder (`guiding_question` -> `concept_name` -> `workflow_idea` -> `single_command`), never dumps full multi-command solutions even when begged, contextual replies for active conflicts (incl. `rebase-demo.txt`) and repo state.
  - Pure `lib/rpc-contracts.ts`: typed RPC dispatcher (`highlight_commit`, `suggest_command`, `run_checks`, `open_lab`) shared by offline mentor and future LiveKit data channel.
  - `components/MentorPanel.tsx`: Ducky panel showing offline/voice status, 4-step hint-ladder dots, message thread, quick actions (`Next Hint`, `Explain State`, `Run Checks`), and message input.
  - `__tests__/mentor.test.ts`: pure Node v26 unit tests covering step climbing, never-spoil refusal, single-command ghost suggestion at step 4, and RPC tool dispatch.
- **Python Agent (`agent/`):**
  - `src/ducky_agent/domain/labs.py`: private `LabMentorNote` registry covering all 12 labs across all 8 phases (including `phase-4-rebase-demo`), pure stdlib.
  - `scenarios.yaml`: 5 simulated Git students (including one begging for the full rebase answer and one blocked on protected `main`).
  - `tests/test_labs.py`: stdlib unittest verifying all 12 labs carry complete 4-step hint ladders.
- **Workspace Integration (`WorkspacePlayground.tsx`):**
  - Mounts `MentorPanel` alongside the workspace, wires `highlightedRef` into `CommitGraph`, and wires step-4 `singleCommand` ghost text into `GitTerminal` (`Tab` to accept!).

### Out of Scope
- No live LiveKit Cloud credentials or paid external model calls required to pass tests or run locally.
- Production auth hardening for LiveKit token endpoints (tracked separately before public deployment).

## Capabilities

### New Capabilities
- `mentor`: Offline 4-step hint-ladder mentor, typed RPC action dispatcher, MentorPanel UI, and Python `ducky_agent` 8-phase mentor note catalog.

### Modified Capabilities
- *(none)*

## Impact

- `web/src/features/mentor/**`
- `web/src/shared/components/WorkspacePlayground.tsx`
- `web/src/shared/lib/modules.ts`
- `agent/src/ducky_agent/domain/labs.py`
- `agent/scenarios.yaml`
- `agent/tests/test_labs.py`
- `ARCHITECTURE.md`
- Roadmap phases served: **All 8 phases (Ducky mentoring + ghost-text hints + DAG highlights)**.
