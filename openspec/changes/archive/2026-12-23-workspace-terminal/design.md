# Design

## Context

See `proposal.md` for motivation and scope. `git-engine` (27/27 tests) and `dag-graph` (5/5 tests) are merged on `develop`. Visual design tokens live in `DESIGN.md` and `web/src/app/globals.css`.

## Goals / Non-Goals

**Goals:**
- Keep pure logic (`terminal/lib/prompt.ts`, `workspace-inspector/lib/{conflicts,zones}.ts`) free of React/DOM imports and test directly under Node v26 `--experimental-strip-types`.
- Keep `web/src/app/page.tsx` thin by delegating client interactivity to `WorkspacePlayground.tsx`.
- Strictly honor `DESIGN.md`: Operate mode, full borders, semantic color + icon + text labels, keyboard navigation (`↑`/`↓`, `Tab`, `Ctrl+L`), `lucide-react` icons only.

**Non-Goals:**
- No `xterm.js` or Monaco editor dependency (keeps Docker install fast and bundle tiny; clean native controls work deterministically across browsers).
- No Ducky voice bridge or lab switcher yet (Branches 7 and 10).

## Decisions

1. **Pure line-based conflict marker parser (`lib/conflicts.ts`):**
   - Tracks `<<<<<<<`, `=======`, `>>>>>>>` with start/end line indices so multiple conflict blocks in the same file resolve cleanly in place.
2. **Pre-seeded interactive starter repo in `WorkspacePlayground.tsx`:**
   - Seeds a clean Git repo with a couple of commits (`README.md`) so the DAG graph, commit details, and 3-zone inspector look rich immediately on first load, with a one-click `Reset` button.
3. **Clear `Tab` ghost-text contract:**
   - `GitTerminal` accepts an optional `suggestion?: CommandSuggestion | null` prop so Branch 10 (`feature/ducky-bridge`) plugs in the 4-step hint ladder's single-command suggestion with zero rewrite!

## Risks / Trade-offs

- **Risk:** Inline conflict editor edits could leave stale `workingDir` vs `stagingIndex` → **Mitigation:** Saving calls a clean `onSaveFile(path, content)` callback that updates `workingDir` immutably and prints a concise tip (`git add <path>`) when conflict markers are gone.
- **Risk:** `web/node_modules` isn't installed in this sandbox → **Mitigation:** Thoroughly unit-test all pure modules under Node v26 and verify strict TS syntax + OpenSpec validation.
