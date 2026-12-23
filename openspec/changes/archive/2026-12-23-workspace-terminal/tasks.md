# Tasks

## 1. Interactive Terminal (`web/src/features/terminal/`)

- [x] 1.1 Implement pure `lib/prompt.ts` (`formatPrompt`, `getGhostSuffix`) and unit tests in `__tests__/prompt.test.ts`; verify all prompt tests pass under Node v26.
- [x] 1.2 Build `components/GitTerminal.tsx` (command history `↑`/`↓`, `Tab` ghost-text accept, `Ctrl+L` clear, semantic output rows) and update `index.ts` and `README.md`.

## 2. Workspace Inspector (`web/src/features/workspace-inspector/`)

- [x] 2.1 Implement pure `lib/conflicts.ts` (`parseConflictBlocks`, `resolveConflictBlock`, `resolveAllConflicts`) and `lib/zones.ts` (`classifyRepoZones`) with unit tests in `__tests__/inspector.test.ts`; verify all tests pass under Node v26.
- [x] 2.2 Build `components/ThreeZonePanel.tsx` and `components/ConflictEditor.tsx` using `DESIGN.md` tokens and `lucide-react` icons, and update `index.ts` and `README.md`.

## 3. Live Workspace Wiring & Docs

- [x] 3.1 Create `web/src/shared/components/WorkspacePlayground.tsx` connecting `useGitRepo`, `CommitGraph`, `CommitDetails`, `GitTerminal`, `ThreeZonePanel`, and `ConflictEditor`, and mount it from thin `web/src/app/page.tsx`.
- [x] 3.2 Run all Node test suites (`git-engine`, `dag-graph`, `terminal`, `workspace-inspector`), update `modules.ts` and `ARCHITECTURE.md`, and run `openspec validate --all --strict`.

## Workflow follow-up

- Verify against specs, archive `workspace-terminal`, and merge `feature/workspace-terminal` into `develop` when approved.
