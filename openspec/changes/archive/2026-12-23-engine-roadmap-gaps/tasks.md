# Tasks

## 1. Decompose History Commands & Extend State Types

- [x] 1.1 Extend `web/src/features/git-engine/types.ts` and `lib/state.ts` defaults with `tagObjects`, `worktree.prunable`, `conflict.conflictKinds`, `conflict.rebaseTodo`, `RemoteState.{tags,protectedBranches,pullRequests}`, `submodules`, and `hooks`; verify existing 19 tests still pass.
- [x] 1.2 Split `lib/commands/history.ts` into `lib/commands/history/{shared,merge,rebase,cherry-pick,revert,reset,index}.ts`, remove `history.ts`, update imports in `execute.ts` and `remotes.ts`, and verify all 19 existing tests pass unchanged.

## 2. Phase 3 & Phase 4 Core Engine Gaps

- [x] 2.1 Add explicit `CONFLICT (add/add)` detection and messaging in `lib/diff.ts` and `history/merge.ts`, plus `git rebase --skip` and interactive rebase todo actions (`pick`, `reword`, `edit`, `squash`, `fixup`, `drop`, reorder) in `history/rebase.ts`; verify with tests in `roadmap-gaps.test.ts`.
- [x] 2.2 Add `git worktree prune` in `lib/commands/advanced.ts` and verify stale entries are cleared while active worktrees stay intact.

## 3. Phase 5 Tags & Remote Protection

- [x] 3.1 Update `cmdTag` and `cmdShow` to store and display annotated vs. lightweight `tagObjects` (`git tag -n`, `git show <tag>`) and verify via unit tests.
- [x] 3.2 Update `lib/commands/remotes.ts` with `push --tags`, `push <remote> <tag>`, `push <remote> --delete <tag>`, `fetch --tags`, and `protectedBranches` rejection; verify via unit tests.

## 4. Phase 7 Advanced Commands & Pure Helpers

- [x] 4.1 Add `lib/ignore.ts` (`.gitignore` matcher + `git check-ignore`) and `git clean` (`-n`, `-f`, `-d`, `-x`) wired in `execute.ts`; verify via unit tests.
- [x] 4.2 Add declarative `lib/hooks.ts` (`pre-commit`, `commit-msg`) invoked in `cmdCommit`, plus `git submodule` (`add`, `status`, `update`) and `git gc`/`git fsck` in `advanced.ts`; verify via unit tests.

## 5. Verification & Branch Hygiene

- [x] 5.1 Run `node --test --experimental-strip-types src/features/git-engine/__tests__/*.test.ts` from `web/` and confirm all existing and new tests pass with zero DSA content.
- [x] 5.2 Run `openspec validate engine-roadmap-gaps --strict`, update `web/src/features/git-engine/README.md`, and verify clean `git status` before committing on `feature/engine-roadmap-gaps`.

## Workflow follow-up

- Verify against specs and archive `engine-roadmap-gaps` into `openspec/specs/git-engine/spec.md` before merging `feature/engine-roadmap-gaps` into `develop`.
