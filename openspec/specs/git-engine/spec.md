# git-engine Specification

## Purpose
Defines the pure, immutable in-browser virtual Git engine, command execution contract, and backend `RepoSnapshot` serialization implemented in `web/src/features/git-engine/`.

## Requirements

### Requirement: Pure Immutable Command Execution
`executeCommand(state, rawInput)` SHALL be a pure function with zero React or DOM imports that returns a `GitCommandResult` without mutating the input `GitRepoState`.

#### Scenario: Running a valid or failing command
- **WHEN** `executeCommand(state, rawInput)` runs on any valid or invalid command
- **THEN** the original `state` object remains deeply unchanged and `nextState.commandLog` records non-empty commands

### Requirement: Core Git Command Support
The engine SHALL execute basic, intermediate, and advanced virtual Git commands plus safe shell helpers needed for browser-based practice.

#### Scenario: Basic setup, staging, and branching
- **WHEN** a learner runs `init`, `config`, `status`, `log`, `diff`, `show`, `add`, `restore`, `rm`, `commit`, `branch`, `switch`, `checkout`, or `tag`
- **THEN** the engine updates repository trees, staging index, commits, refs, or tags deterministically with Git-like output

#### Scenario: Merging, rebasing, and history rewriting
- **WHEN** a learner runs `merge`, `rebase` (`--continue`, `--abort`, `-i`/`--squash`, `--onto`), `cherry-pick`, `revert`, or `reset` (`--soft`, `--mixed`, `--hard`)
- **THEN** the engine updates the DAG, preserves orphaned commits for `reflog` on hard reset, and writes conflict markers (`<<<<<<< HEAD`, `=======`, `>>>>>>>`) when lines diverge

#### Scenario: Recovery, bisect, worktree, and remotes
- **WHEN** a learner runs `stash`, `reflog`, `bisect`, `worktree` (`add`, `list`, `remove`), `remote`, `fetch`, `pull`, or `push` (`-u`, `--force`, `--force-with-lease`)
- **THEN** the engine performs the deterministic state transition and reports non-fast-forward or invalid-ref errors safely

### Requirement: Backend RepoSnapshot Alignment
`toRepoSnapshot(state, meta?)` SHALL emit the exact snake_case fields consumed by `agent/src/ducky_agent/domain/models.py` (`RepoSnapshot`).

#### Scenario: Serializing active repository state for Ducky
- **WHEN** `toRepoSnapshot(state, meta)` is called
- **THEN** the returned object includes `lab_id`, `lab_title`, `branch`, `head_commit`, `detached_head`, `staged_files`, `unstaged_files`, `untracked_files`, `conflicted_files`, and `recent_commands`

### Requirement: Rebase Skip and Interactive Todo Actions
The engine SHALL support `git rebase --skip` during a paused rebase conflict and SHALL support `pick`, `reword`, `edit`, `squash`, `fixup`, and `drop` todo operations with reordering.

#### Scenario: Skipping a conflicting rebase commit
- **WHEN** a rebase is paused on a conflict and the learner runs `git rebase --skip`
- **THEN** the engine drops the conflicting commit, clears its conflict markers, and continues replaying remaining commits or completes the rebase

#### Scenario: Reordering and modifying commits via rebase todo
- **WHEN** an interactive rebase applies a todo list containing `reword`, `edit`, `squash`, `fixup`, `drop`, or reordered entries
- **THEN** the resulting commit history reflects the exact order, combined trees, and updated commit messages

### Requirement: Add-Add Conflict Detection
The engine SHALL classify and report `CONFLICT (add/add)` when a merge, rebase, or cherry-pick introduces the same new file path with differing content on both sides.

#### Scenario: Both branches add the same filename with different content
- **WHEN** neither side had the file at the merge base and both sides created it with different content
- **THEN** the engine records `"add/add"` in `conflict.conflictKinds`, emits `CONFLICT (add/add): Merge conflict in <path>`, and writes conflict markers

### Requirement: Worktree Pruning
The engine SHALL support `git worktree prune` to remove stale or prunable worktree metadata entries without affecting active worktrees.

#### Scenario: Pruning stale worktree metadata
- **WHEN** a worktree entry is marked `prunable` and the learner runs `git worktree prune`
- **THEN** the stale entry is removed from `state.worktrees` and active worktrees remain intact

### Requirement: Annotated Tag Metadata and Remote Tag Sync
The engine SHALL distinguish annotated tags from lightweight tags in state and SHALL support pushing, fetching, and deleting tags on remotes.

#### Scenario: Creating and inspecting an annotated tag
- **WHEN** a learner creates a tag with `git tag -a v1.0.0 -m "First release"` and runs `git tag -n` or `git show v1.0.0`
- **THEN** output includes the tag message, tagger identity, and annotated object metadata

#### Scenario: Pushing and deleting tags on a remote
- **WHEN** a learner runs `git push --tags`, `git push origin v1.0.0`, `git fetch --tags`, or `git push origin --delete v1.0.0`
- **THEN** `state.remotes[name].tags` is updated accurately without mutating branch refs

### Requirement: Working Tree Clean and Gitignore Matching
The engine SHALL support `.gitignore` rule evaluation with `git check-ignore` and untracked file cleanup with `git clean` (`-n`, `-f`, `-d`, `-x`).

#### Scenario: Dry-run and force clean
- **WHEN** a learner runs `git clean -n` followed by `git clean -fd`
- **THEN** `-n` lists files without deleting them and `-fd` deletes untracked non-ignored paths while preserving tracked and ignored files unless `-x` is passed

#### Scenario: Checking ignored files
- **WHEN** `.gitignore` contains patterns (including comments, trailing `/`, and `!` negation) and the learner runs `git check-ignore -v <path>`
- **THEN** the engine reports the matching rule line or exits non-zero when not ignored

### Requirement: Simulated Hooks, Submodules, and Maintenance
The engine SHALL support simulated `pre-commit`/`commit-msg` hooks, `git submodule` (`add`, `status`, `update`), and maintenance commands (`git gc`, `git fsck`).

#### Scenario: Pre-commit hook blocking a commit
- **WHEN** a failing `pre-commit` hook is configured in `state.hooks` and the learner runs `git commit`
- **THEN** the commit is aborted with the hook error message and `HEAD` remains unchanged

#### Scenario: Inspecting dangling commits with fsck
- **WHEN** orphaned commits exist after `git reset --hard` and the learner runs `git fsck`
- **THEN** output lists the unreachable commit hashes while leaving them recoverable via `reflog`

### Requirement: Protected Branch Push Enforcement
The engine SHALL reject direct pushes to branches listed in `RemoteState.protectedBranches` to model collaborative Pull Request workflows.

#### Scenario: Pushing directly to protected main
- **WHEN** `main` is in `remotes.origin.protectedBranches` and the learner runs `git push origin main`
- **THEN** the push fails with a clear protected-branch rejection directing the learner to push a feature branch and open a Pull Request
