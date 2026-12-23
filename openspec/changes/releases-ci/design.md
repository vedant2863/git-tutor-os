# Design

## Context

See `proposal.md` for motivation and scope. `git-engine` already tracks lightweight vs. annotated tags (`refs.tags` + `refs.tagObjects`) and remote tag sync (`push --tags`, `fetch --tags`, `--delete`).

## Goals / Non-Goals

**Goals:**
- Keep `lib/` 100% pure, deterministic TypeScript with `.ts` relative imports for Node v26 testing.
- Model real-world GitHub Releases + GitHub Actions CI + Render `development`/`production` deployment flows accurately with zero external API keys.
- Style `ReleasesCiPanel.tsx` using `DESIGN.md` tokens and `lucide-react` icons.

**Non-Goals:**
- No live webhooks, OAuth tokens, or external HTTP calls.
- No mounting into `WorkspacePlayground` until Branch 9 (`feature/labs-phases-5-8`) wires Phase 5–6 labs cleanly, keeping `releases-ci` self-contained and composable.

## Decisions

1. **Separate `releases-ci` feature slice:**
   - Keeps deployment concepts cleanly outside `git-engine` (which models pure Git internals).
2. **Pure immutable state reducers:**
   - `deployToRender(current, env, version)` and `rollbackRender(current, env, targetVersion)` mirror our `git-engine` immutability guarantee and work seamlessly inside Phase 6 lab check evaluators.

## Risks / Trade-offs

- **Risk:** Learners confuse simulated CI/Render state with real hosting → **Mitigation:** Label clearly as `Simulated pipeline` and include inspectable workflow concepts (`.github/workflows/ci.yml` / `render.yaml`) in Phase 6 labs on Branch 9.
