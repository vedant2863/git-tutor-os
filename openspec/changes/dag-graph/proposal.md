# Proposal

## Why

Learners build a real mental model of Git when they can *see* commits, branch pointers, `HEAD` movement, merge curves, tags, worktrees, bisect markers, and orphaned reflog commits update in real time. Establishing `DESIGN.md` alongside this first rich visual UI slice also locks down the Impeccable visual system for all upcoming workspace, lab, release, and mentor UI branches.

## What Changes

- **Impeccable Design System:** Author root `DESIGN.md` recording the dark developer-tool palette, typography, elevation/depth, spacing rhythm, semantic Git ref badge system, and accessibility floor established in `web/src/app/globals.css`.
- **Pure DAG Layout Engine (`web/src/features/dag-graph/lib/layout.ts`):** Topological DAG layout with `main`/`master` pinned to lane 0, curved Bezier edges, merge parent connectors, dashed edges for orphan/reflog commits, and complete decorations (local branches, remote-tracking refs, annotated vs. lightweight tags, `HEAD`/detached `HEAD`, worktrees, bisect `bad`/`good`/`current`).
- **Interactive SVG Graph (`components/CommitGraph.tsx`):** Accessible, keyboard-focusable SVG graph with commit selection, mentor highlight pulse (`highlightedRef`), conflict status indicator, and empty-repo state.
- **Commit Inspector (`components/CommitDetails.tsx`):** Displays selected commit hash, parents, author, message, timestamp, annotated tag details, changed files relative to first parent, and copy-hash control.
- **Unit Tests (`__tests__/layout.test.ts`):** Pure Node v26 unit tests covering lane assignment, merge edges, orphan commits, detached `HEAD`, bisect flags, worktrees, and annotated tags.

### Out of Scope
- No interactive terminal or 3-zone file/conflict editor (Branch 6: `feature/workspace-terminal`).
- No 8-phase labs or `rebase-demo.txt` exercise UI (Branch 7: `feature/labs-phases-1-4`).
- No GitHub Releases/Actions/Render panel (Branch 8: `feature/releases-ci`).
- No LiveKit or offline mentor panel (Branch 10: `feature/ducky-bridge`).

## Capabilities

### New Capabilities
- `dag-graph`: Topological commit DAG layout and interactive SVG commit graph visualization driven by `GitRepoState`.

### Modified Capabilities
- *(none)*

## Impact

- `DESIGN.md` (new Impeccable design system doc)
- `web/src/features/dag-graph/**` (`types.ts`, `lib/layout.ts`, `components/{CommitGraph,CommitDetails}.tsx`, `index.ts`, `README.md`, `__tests__/layout.test.ts`)
- `web/src/shared/lib/modules.ts`
- `ARCHITECTURE.md`
- Roadmap phases served: **Phase 1 (DAG/HEAD/branches), Phase 2 (remote-tracking refs/merges), Phase 3 (worktrees), Phase 4 (conflicts/rebases), Phase 5 (annotated vs. lightweight tags), Phase 7 (reflog orphans & bisect)**.
