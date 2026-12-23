# Proposal

## Why

Phases 5 and 6 of the Git learning roadmap cover **Semantic Versioning (`v1.0.0` -> `v1.1.0` -> `v1.1.1` -> `v2.0.0`)**, **GitHub Releases**, **GitHub Actions CI/CD pipelines**, **production vs. development environments**, and **version-based Render deployments & rollbacks**. Keeping this simulation in its own vertical feature slice (`web/src/features/releases-ci/`) preserves clean boundaries from `git-engine`.

## What Changes

- **New Feature Slice (`web/src/features/releases-ci/`):**
  - `types.ts` — `SemVer`, `BumpKind`, `ReleaseRecord`, `CiStage`, `CiRun`, `DeployEnvironment`, `RenderDeploymentState`.
  - `lib/semver.ts` — pure parser, validator, formatter, and bumper (`major`, `minor`, `patch`) with strict `vX.Y.Z` validation.
  - `lib/releases.ts` — pure GitHub Release builder from `GitRepoState` tags + automatic Conventional-Commit-friendly changelog generator between consecutive tags.
  - `lib/pipeline.ts` — deterministic GitHub Actions CI/CD simulator (`lint` -> `test` -> `build` -> `deploy`), plus Render `dev`/`prod` deploy and instant rollback helpers.
  - `components/ReleasesCiPanel.tsx` — crisp Operate-mode panel showing SemVer calculator, tag-to-release creator, CI pipeline run stages, and Render `dev`/`prod` active versions with rollback buttons.
  - `__tests__/releases-ci.test.ts` — pure Node v26 unit tests covering SemVer bumps, changelog generation, release creation, CI run stages, Render deploy, and rollback.

### Out of Scope
- No real GitHub API, Render API, or network calls.
- No Phase 5–8 curriculum labs wiring yet (Branch 9: `feature/labs-phases-5-8`).
- No LiveKit or offline Ducky mentor integration yet (Branch 10: `feature/ducky-bridge`).

## Capabilities

### New Capabilities
- `releases-ci`: Deterministic Phase 5 SemVer helper and Phase 6 GitHub Releases, Actions CI/CD pipeline, and Render environment deploy/rollback simulator.

### Modified Capabilities
- *(none)*

## Impact

- `web/src/features/releases-ci/**`
- `web/src/shared/types/index.ts` (if adding optional feature key? Keep `modules.ts` clean or add `"releases-ci"` cleanly)
- `ARCHITECTURE.md`
- Roadmap phases served: **Phase 5 (Git Tags & SemVer) and Phase 6 (GitHub Releases & Render Deployment)**.
