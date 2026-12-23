# Tasks

## 1. Contracts & Pure Release/CI Simulation

- [x] 1.1 Create `web/src/features/releases-ci/types.ts` with SemVer, release, CI stage/run, and Render deployment types.
- [x] 1.2 Implement `lib/semver.ts` (`parseSemVer`, `formatSemVer`, `bumpSemVer`), `lib/releases.ts` (`generateChangelog`, `createReleaseFromTag`), and `lib/pipeline.ts` (`createInitialDeployState`, `runCiPipeline`, `deployToRender`, `rollbackRender`).
- [x] 1.3 Add `web/src/features/releases-ci/__tests__/releases-ci.test.ts` and verify all tests pass under Node v26.

## 2. UI Component & Documentation

- [x] 2.1 Build `web/src/features/releases-ci/components/ReleasesCiPanel.tsx` with SemVer bump preview, tag-to-release creator, CI pipeline stages, and Render `development`/`production` deploy + rollback controls.
- [x] 2.2 Create `web/src/features/releases-ci/index.ts` and `README.md`, and update `ARCHITECTURE.md` Git Flow table.

## 3. Verification & Hygiene

- [x] 3.1 Run all Node test suites (`git-engine`, `dag-graph`, `terminal`, `workspace-inspector`, `labs`, `releases-ci`) and `openspec validate --all --strict`.

## Workflow follow-up

- Verify against specs, archive `releases-ci`, and merge `feature/releases-ci` into `develop` when approved.
