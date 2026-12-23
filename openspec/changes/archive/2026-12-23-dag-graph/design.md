# Design

## Context

See `proposal.md` for motivation and scope. `web/src/features/git-engine/` exposes pure `GitRepoState` including `commits`, `refs` (`branches`, `tags`, `tagObjects`, `headBranch`, `headCommit`, `detached`), `remotes`, `worktrees`, `bisect`, and `conflict`. Tailwind v4 tokens already exist in `web/src/app/globals.css` (`canvas`, `surface`, `surface-raised`, `ink-*`, `cobalt`, `emerald`, `amber`).

## Goals / Non-Goals

**Goals:**
- Keep `lib/layout.ts` 100% pure TypeScript with explicit `.ts` relative imports so Node v26 `--experimental-strip-types` unit tests run instantaneously.
- Use consistent `lucide-react` icons and accessible text labels (zero Unicode emoji icons).
- Follow Impeccable craft floor: ≥4.5:1 contrast, crisp full borders (no one-sided colored accent bars), tabular numerals for hashes/counts, semantic color + text/shape distinction.

**Non-Goals:**
- No zoom/pan canvas physics library dependency (pure SVG with horizontal/vertical scroll fits cleanly inside split IDE panes).
- No modification to `web/src/app/page.tsx` layout overhaul yet (wait until `workspace-terminal` connects graph + terminal + inspector cleanly in Branch 6, keeping `dag-graph` self-contained and composable).

## Decisions

1. **Pure topological DFS ordering with `main`/`master` lane pinning:**
   - Guarantees children appear above parents even when commit timestamps tie.
   - Alternative: timestamp-only sort. Rejected because rapid rebase/cherry-pick commits can share timestamps and invert edges.
2. **SVG Bezier edges with dashed orphan paths:**
   - Straight vertical line when `from.x === to.x`, cubic Bezier when crossing lanes, dashed stroke for unreachable commits after `reset --hard`.
3. **Component split:**
   - `CommitGraph.tsx`: SVG rendering, lane nodes, ref pills, keyboard focus, empty/conflict states.
   - `CommitDetails.tsx`: selected commit metadata, tag annotation block, changed file list (`added` / `modified` / `deleted`), copy hash action.

## Risks / Trade-offs

- **Risk:** Wide branch fan-out overflows narrow panes → **Mitigation:** Computed SVG `width` + clean horizontal scroll container with themed scrollbar tokens from `globals.css`.
- **Risk:** `web/node_modules` is not installed locally in this environment → **Mitigation:** Test `lib/layout.ts` thoroughly with `node --test --experimental-strip-types`, verify strict TypeScript syntax cleanly, and note clearly if `tsc`/`next build` cannot run without `node_modules`.
