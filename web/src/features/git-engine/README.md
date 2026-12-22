# `git-engine`

Virtual in-browser Git engine and command parser for Git Tutor OS.

## Status (Feature 1)
- Types and barrel exports only.
- No simulation logic is implemented on `feature/foundation-setup`.

## Planned Responsibilities
- In-memory object store, refs (`HEAD`, branches, tags), staging index, working directory, and stash.
- Deterministic command parser for core and advanced Git commands (`init`, `add`, `commit`, `branch`, `switch`, `merge`, `rebase`, `reset`, `revert`, `cherry-pick`, `reflog`, `stash`).
- Pure state transitions returning structured stdout/stderr and updated `GitRepoState`.

## Target Subfolders
- `lib/` — object store, parser, and command executors.
- `hooks/` — React state bindings for active repository sessions.
- `types.ts` — shared repository state contracts.
