# Design

## Context

See `proposal.md` for motivation and scope. `labs` (Phases 1–4) and `releases-ci` (Phase 5–6 simulator) are already merged on `develop`.

## Goals / Non-Goals

**Goals:**
- Cover **all 8 phases** cleanly across 12 cohesive labs (6 from Phases 1–4 + 6 from Phases 5–8) with every single lab proven solvable via automated Node v26 tests.
- Keep `progress/lib/store.ts` 100% pure (zero `window`/`localStorage` coupling inside reducers) with a tiny safe browser wrapper (`lib/browser.ts`).
- Mount `ReleasesCiPanel` cleanly in `WorkspacePlayground.tsx` as a toggleable tab/section so Phase 5–6 workflows feel cohesive without crowding the DAG and terminal.

**Non-Goals:**
- No cloud database or user accounts (local-first persistence).
- No Ducky voice/offline mentor UI yet (Branch 10).

## Decisions

1. **Pure date-string streak calculation:**
   - Accepts explicit ISO date strings (`YYYY-MM-DD`) so unit tests verify consecutive day, same-day, and broken-streak behavior deterministically with zero flakiness.
2. **Real-world `.github/workflows/ci.yml` and `render.yaml` inside Lab 6.1:**
   - Gives learners inspectable production-grade YAML templates directly in the Conflict/File Editor!

## Risks / Trade-offs

- **Risk:** Adding 6 more labs crowds `LabSidebar` → **Mitigation:** Group cleanly with phase labels, compact cards, and completion checkmarks from `progress/`.
