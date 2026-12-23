# `releases-ci`

Simulated Phase 5 SemVer calculator and Phase 6 GitHub Releases, GitHub Actions CI/CD, and Render environment deploy/rollback simulator.

## Status (Branch 8 — `feature/releases-ci`)
- Pure immutable simulation under `lib/{semver,releases,pipeline}.ts` (zero external network/API calls).
- `ReleasesCiPanel` component built with `DESIGN.md` tokens and `lucide-react` icons.
- Tested with pure Node stdlib tests (`__tests__/releases-ci.test.ts`).
