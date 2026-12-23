# labs Specification

## Purpose

Defines structured, roadmap-aligned interactive Git labs with pure automated repository-state verification checks and a lab selector/runner UI, beginning with Phases 1–4 and the active `rebase-demo.txt` rebase conflict exercise.

## Requirements

### Requirement: Structured Roadmap Labs for Phases 1 through 4
The `labs` feature SHALL provide hands-on labs covering Phase 1 (fundamentals), Phase 2 (branching & remotes), Phase 3 (worktrees), and Phase 4 (rebase conflict in `rebase-demo.txt`, `add/add` conflict, and squash/`reflog` recovery), each carrying a strict 4-step hint ladder and deterministic `createInitialState()`.

#### Scenario: Active default lab starts mid-rebase on rebase-demo.txt
- **WHEN** the learner opens the workspace with default lab `DEFAULT_LAB_ID`
- **THEN** the initial state is actively paused in a rebase conflict with conflict markers (`<<<<<<< HEAD`, `=======`, `>>>>>>>`) inside `rebase-demo.txt`

#### Scenario: Phases 1 through 3 are marked as reviewable
- **WHEN** inspecting lab metadata in `LABS_PHASES_1_4`
- **THEN** Phase 1 and Phase 3 carry `roadmapStatus: "covered"`, Phase 2 carries `"mostly_covered"`, and Phase 4 carries `"in_progress"`

### Requirement: Pure Automated Lab Check Evaluation
`evaluateLab(lab, state)` SHALL execute every check purely against `GitRepoState` without mutating state and return `{ passed, failed, total, allPassed, results }`.

#### Scenario: Completing the rebase-demo.txt lab passes all checks
- **WHEN** a learner resolves `rebase-demo.txt`, runs `git add rebase-demo.txt`, and runs `git rebase --continue`
- **THEN** `evaluateLab` reports `allPassed: true` with zero remaining conflict markers

#### Scenario: Fresh lab state fails completion checks
- **WHEN** `evaluateLab` runs on a newly created lab state
- **THEN** at least one check fails (`allPassed: false`) with a clear actionable detail message

### Requirement: Interactive Lab Sidebar Integration
`WorkspacePlayground` SHALL display `LabSidebar` alongside the DAG graph, terminal, 3-zone inspector, and conflict editor, allowing learners to switch labs, run checks, and reset the active lab cleanly.

#### Scenario: Switching labs resets editor and graph context
- **WHEN** a learner selects a different lab in `LabSidebar`
- **THEN** the repo state, selected file (defaulting to any conflicted file), DAG graph, and check results update immediately for that lab
