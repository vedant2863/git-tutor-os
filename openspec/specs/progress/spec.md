# progress Specification

## Purpose

Persists learner lab completions, attempts, max hint levels used, and study streaks locally in the browser without requiring a backend database.

## Requirements

### Requirement: Pure Progress State Transitions and Streak Tracking
`progress/lib/store.ts` SHALL provide pure immutable reducers to record lab attempts, completions, and daily study streaks, plus safe JSON serialization/deserialization.

#### Scenario: Completing a lab updates record and daily streak
- **WHEN** `recordLabCompletion(snapshot, "phase-4-rebase-demo", "2026-12-23")` is called
- **THEN** the lab record is marked `completed: true` with `completedAt`, and `streak.currentDays` increments accurately on consecutive dates

#### Scenario: Corrupted JSON falls back cleanly
- **WHEN** `deserializeProgress("{not valid json")` is called
- **THEN** it returns a valid empty `ProgressSnapshot` with `version: 1` without throwing

### Requirement: Complete Eight-Phase Lab Catalog
`ALL_LABS` in `web/src/features/labs/lib/catalog.ts` SHALL include structured labs spanning all 8 phases of the Git learning roadmap (12 labs total) while keeping Lab 4.1 (`phase-4-rebase-demo`) as `DEFAULT_LAB_ID`.

#### Scenario: Every roadmap phase 1 through 8 has at least one lab
- **WHEN** inspecting `ALL_LABS`
- **THEN** phases 1, 2, 3, 4, 5, 6, 7, and 8 are all represented with passing automated verification tests
