# Proposal

## Why

The interactive Git workspace is live, and learners now need structured hands-on labs aligned to **Phases 1–4** of the Git learning roadmap — specifically starting right inside the learner's active practical exercise: **a paused rebase conflict in `rebase-demo.txt`** (Phase 4).

## What Changes

- **Lab Curriculum Engine (`web/src/features/labs/`):**
  - Extend `GitLabDefinition` with `phase` (1–8), `roadmapStatus` (`covered | mostly_covered | in_progress | planned`), `conceptNotes`, `commandFamilies`, `hintLadder` (4 steps: guiding question, concept, workflow, single command), and `createInitialState()`.
  - Pure check evaluator (`lib/evaluator.ts`) returning structured check pass/fail summaries.
  - **6 structured labs across Phases 1–4:**
    - **Lab 1.1 (Phase 1 — Covered/Review):** Fundamentals (`init`, `add`, `commit`, `status`, moving branch pointer)
    - **Lab 2.1 (Phase 2 — Mostly Covered/Review):** Branching, `origin/main` tracking, `fetch` vs `pull`, and merge
    - **Lab 3.1 (Phase 3 — Covered/Review):** Linked Worktrees (`add`, `list`, `remove`, `prune`)
    - **Lab 4.1 (Phase 4 — Active Default):** **Paused rebase conflict in `rebase-demo.txt`** (resolve markers, `git add rebase-demo.txt`, `git rebase --continue`; supports exploring `--abort` / `--skip`!)
    - **Lab 4.2 (Phase 4):** `add/add` and content merge conflicts + resolution
    - **Lab 4.3 (Phase 4):** Interactive rebase squash/reorder + `reflog` recovery
- **Lab Sidebar UI (`components/LabSidebar.tsx`):** Phase badges, roadmap status indicators, objectives, live `Run Checks` button, pass/fail check results, and `Reset Lab`.
- **Workspace Integration:** Wire `LabSidebar` into `WorkspacePlayground.tsx`, opening on **Lab 4.1 (`rebase-demo.txt`)** by default while letting learners jump to review Phases 1–3 anytime.
- **Unit Tests:** Pure Node v26 test suite verifying every lab's initial state, check failure before action, and exact passing command sequence!

### Out of Scope
- No Phase 5–8 labs or `releases-ci` simulator yet (Branches 8–9).
- No localStorage progress streak panel yet (Branch 9).
- No LiveKit or offline Ducky chat UI yet (Branch 10).

## Capabilities

### New Capabilities
- `labs`: Structured roadmap-aligned Git labs with pure automated state checks and sidebar runner UI (starting with Phases 1–4 and the active `rebase-demo.txt` conflict exercise).

### Modified Capabilities
- *(none)*

## Impact

- `web/src/features/labs/**`
- `web/src/shared/components/WorkspacePlayground.tsx`
- `web/src/shared/lib/modules.ts`
- `ARCHITECTURE.md`
- Roadmap phases served: **Phases 1–3 (Review) and Phase 4 (Active Priority: `rebase-demo.txt`)**.
