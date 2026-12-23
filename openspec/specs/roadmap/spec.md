# roadmap Specification

## Purpose
Maps the learner's 8-phase Git learning roadmap and Git Flow feature branches 1:1 with OpenSpec changes and Impeccable quality gates.

## Requirements

### Requirement: Complete Eight-Phase Git Learning Roadmap
Git Tutor OS SHALL cover all eight roadmap phases sequentially while highlighting the learner's active paused exercise (`rebase-demo.txt` rebase conflict in Phase 4) first.

#### Scenario: Resuming active Phase 4 exercise
- **WHEN** Phase 4 interactive labs ship
- **THEN** the default starting lab places the learner directly inside the paused rebase conflict in `rebase-demo.txt` with Phases 1–3 marked as Covered / Review

### Requirement: One Feature Branch and One OpenSpec Change at a Time
Every future capability SHALL execute on a single Git Flow `feature/*` branch branched from `develop` and paired with one OpenSpec change following `propose -> apply -> verify -> archive`.

#### Scenario: Branch progression order
- **WHEN** progressing through planned branches after `feature/specs-and-design`
- **THEN** branches execute in order: `feature/engine-roadmap-gaps`, `feature/dag-graph`, `feature/workspace-terminal`, `feature/labs-phases-1-4`, `feature/releases-ci`, `feature/labs-phases-5-8`, and `feature/ducky-bridge`

### Requirement: Impeccable Visual Quality Gate on UI Branches
Branches that introduce or modify visual user interfaces (`feature/dag-graph` through `feature/ducky-bridge`) SHALL follow the configured Impeccable `code-first` workflow (`buildPath: "code"`).

#### Scenario: Shipping a UI branch
- **WHEN** a UI feature branch is prepared for review
- **THEN** it conforms to `PRODUCT.md` and `DESIGN.md` (authored on `feature/dag-graph`) and completes visual verification before merging into `develop`
