# releases-ci Specification

## Purpose

Simulates Phase 5 Semantic Versioning rules and Phase 6 GitHub Releases, GitHub Actions CI/CD runs, and Render version-based deployments and rollbacks deterministically in the browser.

## Requirements

### Requirement: Semantic Versioning Parsing and Bumping
`parseSemVer`, `formatSemVer`, and `bumpSemVer` SHALL validate `vMAJOR.MINOR.PATCH` strings and bump major, minor, or patch components accurately following SemVer rules.

#### Scenario: Bumping through a real release progression
- **WHEN** `v1.0.0` is bumped with `"minor"`, then `"patch"`, then `"major"`
- **THEN** the results are `"v1.1.0"`, `"v1.1.1"`, and `"v2.0.0"` in order

#### Scenario: Rejecting invalid SemVer tag names
- **WHEN** `parseSemVer("release-final")` is called
- **THEN** it returns `null` without throwing

### Requirement: Tag-Based GitHub Release and Changelog Creation
`createReleaseFromTag(state, tagName, existingReleases)` SHALL create a release linked to an existing Git tag and generate changelog notes from commits since the previous tag.

#### Scenario: Creating release v1.1.0 from tag
- **WHEN** `v1.0.0` and `v1.1.0` exist as Git tags with commits between them
- **THEN** `createReleaseFromTag` generates release `v1.1.0` with commit messages grouped cleanly in `notes`

#### Scenario: Rejecting release creation for missing tag
- **WHEN** the requested tag does not exist in `state.refs.tags`
- **THEN** `createReleaseFromTag` returns `{ ok: false, error }` without modifying releases

### Requirement: Simulated CI/CD Pipeline and Render Deployments
`runCiPipeline(ref, environment)` SHALL simulate `lint`, `test`, `build`, and `deploy` stages, and `deployToRender` / `rollbackRender` SHALL track active versions and history per environment (`development` and `production`).

#### Scenario: Deploying v1.1.0 and rolling back to v1.0.0
- **WHEN** `production` has active release `v1.0.0`, deploys `v1.1.0`, and then rolls back to `v1.0.0`
- **THEN** `activeVersion` returns to `"v1.0.0"` while `history` preserves both deployments and the rollback event
