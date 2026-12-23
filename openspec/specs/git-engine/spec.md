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
