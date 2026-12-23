# `dag-graph`

Live SVG commit DAG visualizer and commit details inspector driven directly by `GitRepoState`.

## Status (Branch 5 — `feature/dag-graph`)
- Pure topological layout engine implemented in `lib/layout.ts` (zero React/DOM dependencies).
- Accessible `CommitGraph` and `CommitDetails` React components implemented using `DESIGN.md` tokens and `lucide-react` icons.
- Tested with pure Node stdlib tests (`node:test`, `node:assert/strict`) using `--experimental-strip-types`.

## Public API (`index.ts`)
- `layoutCommitGraph(state, options?)` — returns `{ nodes, edges, width, height, laneCount, orphanCount }`.
- `getCommitChanges(state, hash)` — lists `added`, `modified`, and `deleted` paths relative to first parent.
- `<CommitGraph />` — interactive SVG commit graph with branch, remote, tag (annotated vs. lightweight), `HEAD`/detached `HEAD`, worktree, bisect, orphan, conflict, and mentor highlight indicators.
- `<CommitDetails />` — selected commit inspector with copyable SHA, parent navigation, annotated tag metadata, and changed files.
