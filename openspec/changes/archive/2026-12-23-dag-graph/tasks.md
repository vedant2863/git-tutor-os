# Tasks

## 1. Design System

- [x] 1.1 Create root `DESIGN.md` documenting Git Tutor OS visual tokens, typography, depth, semantic ref badges, and Impeccable craft-floor rules; verify alignment with `web/src/app/globals.css`.

## 2. Pure DAG Layout Engine

- [x] 2.1 Update `web/src/features/dag-graph/types.ts` with `DagTagBadge`, `DagNodeLayout`, `DagEdgeLayout`, `DagLayout`, and `DagOptions`.
- [x] 2.2 Implement `web/src/features/dag-graph/lib/layout.ts` (topological DFS sort, lane pinning for `main`/`master`, Bezier edge paths, orphan/reflog detection, decorations, changed-file helper `getCommitChanges`).
- [x] 2.3 Add `web/src/features/dag-graph/__tests__/layout.test.ts` and verify all layout tests pass under `node --test --experimental-strip-types`.

## 3. React Components & Exports

- [x] 3.1 Build `web/src/features/dag-graph/components/CommitGraph.tsx` with accessible keyboard/click selection, semantic branch/remote/tag/HEAD/worktree/bisect pills, highlight pulse, conflict banner, and empty state.
- [x] 3.2 Build `web/src/features/dag-graph/components/CommitDetails.tsx` with hash copy, parent links, author/timestamp, annotated tag metadata, and changed files list.
- [x] 3.3 Update `web/src/features/dag-graph/index.ts`, `README.md`, `web/src/shared/lib/modules.ts`, and `ARCHITECTURE.md` status row.

## 4. Verification & Hygiene

- [x] 4.1 Run all `dag-graph` and `git-engine` Node tests and `openspec validate --all --strict`; verify zero DSA content and clean `git status`.

## Workflow follow-up

- Verify against specs, archive `dag-graph`, and merge `feature/dag-graph` into `develop` when approved.
