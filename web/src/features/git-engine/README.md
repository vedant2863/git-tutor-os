# `git-engine`

Pure, immutable in-browser Git engine and command parser for Git Tutor OS.

## Status (Feature 2)
- Implemented on `feature/git-engine` with zero React/DOM dependencies inside `lib/`.
- Tested with pure Node stdlib tests (`node:test`, `node:assert/strict`) using `--experimental-strip-types`.

## Public API (`index.ts`)
- `createEmptyRepo(options?)` / `createInitializedRepo(options?)` — build clean initial repository states.
- `executeCommand(state, rawInput)` — execute a Git command or safe workspace helper and return `{ ok, stdout, stderr, nextState }`.
- `toRepoSnapshot(state, meta?)` — convert `GitRepoState` into the snake_case `RepoSnapshot` contract shared with `agent/src/ducky_agent/domain/models.py`.
- `useGitRepo(initialState?)` — thin React hook wrapping `executeCommand`, `loadState`, `resetRepo`, and local command history.

## Supported Commands
- **Setup & inspection**: `init`, `config`, `status`, `log`, `diff`, `show`
- **Staging & commits**: `add`, `restore`, `rm`, `commit`
- **Branching & tags**: `branch`, `switch`, `checkout`, `tag`
- **History & conflict workflows**: `merge` (fast-forward, 3-way, `--no-ff`, conflict markers), `rebase` (`--continue`, `--abort`, `-i`/squash), `cherry-pick`, `revert`, `reset` (`--soft`, `--mixed`, `--hard`)
- **Recovery & advanced workflows**: `stash` (`push`, `pop`, `list`, `apply`, `drop`), `reflog`, `bisect` (`start`, `bad`, `good`, `reset`), `worktree` (`add`, `list`, `remove`)
- **Remotes & safe shell helpers**: `remote`, `fetch`, `pull`, `push` (incl. `-u` and `--force-with-lease`), `ls`, `cat`, `echo` (`>` / `>>`), `touch`, `rm`, `clear`, `help`

## Structure
- `types.ts` — immutable repository state, metadata, command result, and snapshot contracts.
- `lib/state.ts` — state constructors, commit helpers, reflog/command logging, and file status calculation.
- `lib/refs.ts` — ref resolution (`HEAD`, branches, tags, remotes, `HEAD@{n}`, `~`/`^`), ancestry, merge-base, and history walks.
- `lib/diff.ts` — line diffing, unified diff formatting, tree diffs, and three-way file/tree merging with conflict markers.
- `lib/parser.ts` — tokenizer (quotes, combined short flags, `>`/`>>` redirection).
- `lib/commands/` — `setup.ts`, `staging.ts`, `branching.ts`, `history.ts`, `recovery.ts`, `advanced.ts`, `remotes.ts`.
- `lib/execute.ts` — top-level command dispatcher.
- `lib/snapshot.ts` — `toRepoSnapshot()` bridge formatter for the mentor agent.
- `hooks/useGitRepo.ts` — React session hook.
- `__tests__/` — `basic.test.ts`, `intermediate.test.ts`, `advanced.test.ts`.
