# Design

## Context

See `proposal.md` for motivation and scope. Existing `web/src/features/git-engine/lib/` is 100% pure, immutable TypeScript compatible with Node v26 `--experimental-strip-types` (requiring explicit `.ts` relative imports and zero enums/parameter properties). All 19 existing tests pass.

## Goals / Non-Goals

**Goals:**
- Decompose `lib/commands/history.ts` (1,141 lines) into one focused file per command under `lib/commands/history/`.
- Add missing Phase 3, 4, 5, 7, and 8 virtual commands cleanly without breaking any existing command output or `RepoSnapshot` fields.
- Keep zero React/DOM imports across `lib/` and preserve strict immutability.

**Non-Goals:**
- No real filesystem, subprocess, or network calls.
- No UI editors, SVG rendering, or GitHub/Render UI simulation (handled in Branches 5–8).

## Decisions

1. **Split `history.ts` into `lib/commands/history/` directory:**
   - Modules: `shared.ts` (conflict/replay helpers), `merge.ts`, `rebase.ts`, `cherry-pick.ts`, `revert.ts`, `reset.ts`, and `index.ts` barrel.
   - Alternative: keep appending to `history.ts`. Rejected because adding `--skip`, `add/add`, and interactive rebase todo actions would push it past 1,500 lines and hurt maintainability.
2. **Additive, optional state fields in `types.ts`:**
   - Add `tagObjects`, `worktree.prunable?`, `conflict.conflictKinds?`, `conflict.rebaseTodo?`, `remotes[name].tags`, `remotes[name].protectedBranches`, `remotes[name].pullRequests`, `submodules`, and `hooks` with safe empty defaults in `createEmptyRepo()`.
   - Preserves backwards compatibility with all 19 existing tests and `toRepoSnapshot()`.
3. **Pure helper modules for `.gitignore` and hooks:**
   - `lib/ignore.ts` handles pattern parsing/matching (comments, globs, trailing `/`, `!` negation).
   - `lib/hooks.ts` runs declarative simulated hooks (`pre-commit`, `commit-msg`) without arbitrary JS `eval`.

## Risks / Trade-offs

- **Risk:** Splitting `history.ts` breaks relative imports in `execute.ts` or `remotes.ts` → **Mitigation:** Re-export all command functions from `lib/commands/history/index.ts` and re-run all 19 existing tests before adding new tests.
- **Risk:** `.gitignore` regex translation misses edge cases → **Mitigation:** Keep matcher limited to well-tested Git glob rules (`*`, `**`, `?`, trailing `/`, leading `/`, `!` negation, `#` comments) and cover each with unit tests.
- **Risk:** Simulated hooks execute unsafe code → **Mitigation:** Model hooks declaratively (pass/fail + message or simple rule checks like non-empty commit message / forbidden pattern), never `eval()`.
