# Design

## Context

See `proposal.md` for motivation and scope. `git-engine` (27/27 tests) supports all Phase 1–4 commands including `CONFLICT (add/add)`, `git rebase --skip`, `git rebase --continue`, `git rebase --abort`, `git worktree prune`, and `applyRebaseTodo()`.

## Goals / Non-Goals

**Goals:**
- Keep `lib/` pure TypeScript with explicit `.ts` relative imports so Node v26 unit tests execute every lab's real winning command sequence!
- Ensure the default starting lab is **Lab 4.1 (`rebase-demo.txt`)** paused mid-rebase so the learner resumes their exact exercise immediately.
- Keep `LabSidebar.tsx` compact, keyboard-accessible, and faithful to `DESIGN.md` tokens.

**Non-Goals:**
- No localStorage persistence or streak tracking yet (Branch 9).
- No Ducky hint-ladder UI panel yet (Branch 10 — we store `hintLadder` data on every lab cleanly now so Branch 10 plugs straight in!).

## Decisions

1. **Deterministic `createInitialState()` factories:**
   - Every lab builds its starting `GitRepoState` by executing real `executeCommand()` sequences from `createInitializedRepo()`, guaranteeing valid commit graphs, reflogs, remote refs, and conflict markers.
2. **Modular lab files under `lib/phases/`:**
   - `phase-1-3.ts` (Labs 1.1, 2.1, 3.1)
   - `phase-4.ts` (Labs 4.1 `rebase-demo.txt`, 4.2 `add/add` conflict, 4.3 squash + `reflog`)
   - `catalog.ts` (`ALL_LABS`, `DEFAULT_LAB_ID`, `getLabById`)
   - Makes Branch 9 (`feature/labs-phases-5-8`) a clean drop-in addition (`phase-5-8.ts`).

## Risks / Trade-offs

- **Risk:** Check logic could accidentally pass on initial state → **Mitigation:** Automated tests in `__tests__/labs.test.ts` assert **both** `allPassed === false` initially **and** `allPassed === true` after running the real solution command sequence!
