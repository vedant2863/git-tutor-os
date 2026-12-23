# Proposal

## Why

The current `git-engine` (merged from `feature/git-engine`) covers Phases 1–2 basics and part of Phases 3, 4, and 7, but misses specific commands required by the 8-phase Git learning roadmap — most urgently `git rebase --skip`, explicit `add/add` conflict handling, and full interactive rebase todo actions needed for the learner's active Phase 4 exercise (`rebase-demo.txt`). In addition, `lib/commands/history.ts` has grown to 1,141 lines covering five distinct commands and should be decomposed before adding Phase 4–8 behaviors.

## What Changes

- **Phase 3 (Worktrees):** Add `git worktree prune` and prunable worktree state handling.
- **Phase 4 (Advanced Merging & Rebasing):**
  - Split `lib/commands/history.ts` into focused per-command modules under `lib/commands/history/` (`merge.ts`, `rebase.ts`, `cherry-pick.ts`, `revert.ts`, `reset.ts`, `index.ts`).
  - Add `git rebase --skip`.
  - Add explicit `CONFLICT (add/add)` detection and messaging when both sides create the same path with different content.
  - Extend interactive rebase todo support (`pick`, `reword`, `edit`, `squash`, `fixup`, `drop` and reordering).
- **Phase 5 (Tags & Versioning):** Add annotated vs. lightweight `tagObjects` metadata, `git tag -n`, `git show <tag>` annotation output, `git push --tags`, `git push <remote> <tag>`, `git push <remote> --delete <tag>`, and `git fetch --tags` with `RemoteState.tags`.
- **Phase 7 (Advanced Git):** Add `git clean` (`-n`, `-f`, `-d`, `-x`), `.gitignore` matching with `git check-ignore`, simulated `pre-commit`/`commit-msg` hooks, simulated `git submodule` (`add`, `status`, `update`), and maintenance commands (`git gc`, `git fsck`).
- **Phase 8 (Team Workflows support):** Add `RemoteState.protectedBranches` push rejection and clean multi-remote (`origin` + `upstream`) support.

### Out of Scope
- No React UI, SVG DAG visualizer, terminal UI, or conflict editor (Branches 5–6).
- No lab definitions or seeded `rebase-demo.txt` lab UI (Branch 7).
- No GitHub Releases, Actions CI, or Render deployment simulator (Branch 8).
- No LiveKit or offline mentor changes (Branch 10).

## Capabilities

### New Capabilities
- *(none)*

### Modified Capabilities
- `git-engine`: Adds Phase 3, 4, 5, 7, and 8 virtual command behaviors while preserving immutable `executeCommand` and `RepoSnapshot` contracts.

## Impact

- `web/src/features/git-engine/types.ts`
- `web/src/features/git-engine/lib/commands/history/` (replaces `history.ts`)
- `web/src/features/git-engine/lib/commands/{advanced,branching,remotes}.ts`
- `web/src/features/git-engine/lib/{ignore,hooks}.ts`
- `web/src/features/git-engine/lib/execute.ts`
- `web/src/features/git-engine/__tests__/roadmap-gaps.test.ts`
- Roadmap phases served: **Phases 3, 4 (active priority), 5, 7, and engine primitives for Phase 8**.
