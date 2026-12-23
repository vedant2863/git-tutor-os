# `labs`

Roadmap-aligned interactive Git labs with pure state-verification checks and a sidebar lab runner.

## Status (Branch 7 — `feature/labs-phases-1-4`)
- Phases 1–3 marked as *Covered / Mostly covered* review labs (`lib/phases/phase-1-3.ts`).
- Phase 4 defaults directly to **Lab 4.1: paused rebase conflict in `rebase-demo.txt`** (`lib/phases/phase-4.ts`), plus `add/add` conflict resolution and `reflog` recovery.
- Tested in `__tests__/labs.test.ts` (all 6 labs fail initially and pass via real command sequences).
