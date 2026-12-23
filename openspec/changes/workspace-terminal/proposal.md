# Proposal

## Why

Learners now have a pure virtual Git engine and an interactive SVG DAG graph, but still need a safe in-browser Git terminal (with ghost-text `Tab` command suggestions), a 3-zone Working Dir / Staging / `HEAD` inspector, and an inline conflict marker resolver connected together in a usable live workspace.

## What Changes

- **Interactive Terminal (`web/src/features/terminal/`):**
  - Pure prompt builder showing branch/detached hash plus active operation mode (`(REBASING)`, `(MERGING)`, `(BISECTING)`, `(CHERRY-PICKING)`, `(REVERTING)`).
  - Pure ghost-text suffix helper computing inline `Tab`-acceptable completion from a mentor suggestion or current input.
  - `GitTerminal.tsx` with command history (`↑`/`↓`), `Tab` to accept ghost text, `Ctrl+L` clear, and semantic `stdout`/`stderr`/`command` rendering.
- **Workspace Inspector (`web/src/features/workspace-inspector/`):**
  - Pure conflict-marker parser & block resolver (`<<<<<<< HEAD` / `=======` / `>>>>>>> <ref>`, supporting `current`, `incoming`, `both`).
  - Pure 3-zone state classifier (`Working Directory`, `Staging Index`, `HEAD`) plus worktree summary.
  - `ThreeZonePanel.tsx` and `ConflictEditor.tsx` built with `DESIGN.md` tokens and `lucide-react` icons.
- **Live Playground (`web/src/shared/components/WorkspacePlayground.tsx` + thin `web/src/app/page.tsx`):**
  - Connects `useGitRepo`, `CommitGraph`, `CommitDetails`, `GitTerminal`, `ThreeZonePanel`, and `ConflictEditor` into a runnable interactive workspace right on `http://localhost:3000`.
- **Unit Tests:** Pure Node v26 tests for `terminal/lib/prompt.ts` and `workspace-inspector/lib/{conflicts,zones}.ts`.

### Out of Scope
- No 8-phase curriculum labs or `rebase-demo.txt` exercise selector (Branch 7: `feature/labs-phases-1-4`).
- No GitHub Releases, Actions CI, or Render deployment simulator (Branch 8: `feature/releases-ci`).
- No LiveKit or offline Ducky mentor chat panel (Branch 10: `feature/ducky-bridge`).

## Capabilities

### New Capabilities
- `workspace-terminal`: Interactive Git terminal with ghost-text completion, 3-zone repo inspector, conflict marker resolver, and connected live playground shell.

### Modified Capabilities
- *(none)*

## Impact

- `web/src/features/terminal/**`
- `web/src/features/workspace-inspector/**`
- `web/src/shared/components/WorkspacePlayground.tsx`
- `web/src/shared/lib/modules.ts`
- `web/src/app/page.tsx`
- `ARCHITECTURE.md`
- Roadmap phases served: **Phases 1–4 interactive UX (staging/working-dir/HEAD clarity, worktrees, conflicts, and rebase terminal control)**.
