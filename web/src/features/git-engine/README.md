# `git-engine`

Pure, immutable in-browser Git engine and command parser for Git Tutor OS.

## Status (Branch 4 — `feature/engine-roadmap-gaps`)
- Pure, immutable in-browser Git engine with zero React/DOM dependencies inside `lib/`.
- Monolithic `history.ts` split into focused per-command modules under `lib/commands/history/`.
- Covers engine primitives for Phases 1–5, 7, and 8 of the Git learning roadmap.
- Tested with pure Node stdlib tests (`node:test`, `node:assert/strict`) using `--experimental-strip-types`.

## Public API (`index.ts`)
- `createEmptyRepo(options?)` / `createInitializedRepo(options?)` — build clean initial repository states.
- `executeCommand(state, rawInput)` — execute a Git command or safe workspace helper and return `{ ok, stdout, stderr, nextState }`.
- `applyRebaseTodo(state, upstreamRef, todo)` — run interactive rebase todo actions (`pick`, `reword`, `edit`, `squash`, `fixup`, `drop`, reordering).
- `isIgnored(path, gitignore)` / `matchIgnoreRule(path, gitignore)` — evaluate `.gitignore` rules.
- `runHook(state, hook, commitMessage?)` — run declarative simulated `pre-commit` / `commit-msg` hooks.
- `toRepoSnapshot(state, meta?)` — convert `GitRepoState` into the snake_case `RepoSnapshot` contract shared with `agent/src/ducky_agent/domain/models.py`.
- `useGitRepo(initialState?)` — thin React hook wrapping `executeCommand`, `loadState`, `resetRepo`, and local command history.

## Supported Commands
- **Setup & inspection**: `init`, `config`, `status`, `log`, `diff`, `show` (incl. annotated tag objects)
- **Staging & commits**: `add`, `restore`, `rm`, `commit` (runs declarative `pre-commit`/`commit-msg` hooks unless `--no-verify`)
- **Branching & tags**: `branch`, `switch`, `checkout`, `tag` (`-a`, `-m`, `-n`, `-l`, `-d`, lightweight vs. annotated `tagObjects`)
- **History & conflict workflows**: `merge` (ff, 3-way, `--no-ff`, `--ff-only`, content & `add/add` conflicts), `rebase` (`--continue`, `--skip`, `--abort`, `--onto`, `-i`/squash/todo), `cherry-pick`, `revert`, `reset` (`--soft`, `--mixed`, `--hard`)
- **Recovery & advanced workflows**: `stash` (`push`, `pop`, `list`, `apply`, `drop`), `reflog`, `bisect` (`start`, `bad`, `good`, `reset`), `worktree` (`add`, `list`, `remove`, `prune`), `clean` (`-n`, `-f`, `-d`, `-x`), `check-ignore` (`-v`), `submodule` (`add`, `status`, `update`), `gc`, `fsck`
- **Remotes & safe shell helpers**: `remote`, `fetch` (`--tags`), `pull`, `push` (`-u`, `--force-with-lease`, `--tags`, single tag, `--delete`, `protectedBranches`), `ls`, `cat`, `echo` (`>` / `>>`), `touch`, `rm`, `clear`, `help`

## Structure
- `types.ts` — immutable repository state, metadata, command result, and snapshot contracts.
- `lib/state.ts` — state constructors, commit helpers, reflog/command logging, and file status calculation.
- `lib/refs.ts` — ref resolution (`HEAD`, branches, tags, remotes, `HEAD@{n}`, `~`/`^`), ancestry, merge-base, and history walks.
- `lib/diff.ts` — line diffing, unified diff formatting, tree diffs, and three-way file/tree merging with conflict markers.
- `lib/parser.ts` — tokenizer (quotes, combined short flags, `>`/`>>` redirection).
- `lib/ignore.ts` & `lib/hooks.ts` — pure `.gitignore` matcher and declarative hook runner.
- `lib/commands/` — `setup.ts`, `staging.ts`, `branching.ts`, `history/{shared,merge,rebase,cherry-pick,revert,reset,index}.ts`, `recovery.ts`, `advanced.ts`, `remotes.ts`.
- `lib/execute.ts` — top-level command dispatcher.
- `lib/snapshot.ts` — `toRepoSnapshot()` bridge formatter for the mentor agent.
- `hooks/useGitRepo.ts` — React session hook.
- `__tests__/` — `basic.test.ts`, `intermediate.test.ts`, `advanced.test.ts`, `roadmap-gaps.test.ts`.
