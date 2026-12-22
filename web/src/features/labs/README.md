# `labs`

Progressive curriculum of 12 Basic, Intermediate, and Advanced Git labs with automated repository state checks.

## Status (Feature 1)
- Types and barrel exports only.
- The 12 Git lab scenarios and evaluators are not implemented on `feature/foundation-setup`.

## Planned Responsibilities
- Define 12 Git-only labs spanning staging/commits, branching/merging, conflicts, rebasing, interactive history cleanup, cherry-pick, stash, reset/revert, and reflog recovery.
- Provide deterministic check evaluators against `GitRepoState`.
- Expose initial repository fixtures for resetting any lab cleanly.

## Target Subfolders
- `data/` — 12 lab definitions and fixture repositories.
- `components/` — lab selector, instructions, and check checklist.
- `lib/` — check runner utilities.
