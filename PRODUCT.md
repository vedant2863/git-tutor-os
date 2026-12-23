# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Software developers and students learning Git from fundamentals through real-world team collaboration workflows, practicing safely inside the browser without risking real repositories.

## Product Purpose

Git Tutor OS turns an 8-phase Git learning roadmap (fundamentals, branching and collaboration, worktrees, advanced merging and rebasing, tags and SemVer, GitHub Releases and deployment workflows with Render, advanced Git, and team workflows) into hands-on interactive practice with automated state verification. Success means learners understand what Git is doing to the working tree, staging index, and commit DAG — and can resolve conflicts, recover mistakes, and ship releases confidently.

## Positioning

A 100% Git-focused learning environment (zero DSA or algorithm problems) combining a deterministic in-browser virtual Git engine, live commit DAG visualization, a continuation of the learner's active paused rebase conflict in `rebase-demo.txt`, and a Ducky-style mentor using a strict 4-step hint ladder (guiding question, concept name, workflow idea, single command) in both offline text mode and optional real-time LiveKit voice.

## Operating Context

- Learners run Git Tutor OS locally via Docker Compose (`web` offline by default, optional `voice` profile for LiveKit) or directly with `pnpm` and Python.
- Practice spans an 8-phase curriculum where Phases 1–3 start marked as *Covered / Review*, Phase 4 opens on the paused `rebase-demo.txt` rebase conflict, and Phases 5–8 cover tags/SemVer, GitHub Releases + Actions CI + Render deployment/rollback simulations, advanced Git internals, and 8 real-world team workflows.
- Repository development uses Git Flow (one `feature/*` branch at a time), OpenSpec (one change per branch), and Impeccable (`code-first` verification on UI branches).

## Capabilities and Constraints

- **Confirmed scope:** 100% Git learning; zero DSA, LeetCode, or JavaScript algorithm content.
- **Confirmed architecture:** Feature-based frontend (`web/src/features/<feature>/`), layered Python backend (`agent/src/ducky_agent/` with zero LiveKit coupling in `config/`, `domain/`, or `services/`), and deterministic virtual Git execution in the browser (no host filesystem or real GitHub/Render API credentials required).
- **Confirmed mentor behavior:** Never dump full multi-command solutions upfront; climb the 4-step hint ladder one step at a time and offer a single command as ghost text (`Tab` to accept).
- **Open decisions recorded:** Interactive rebase visual todo editor vs. CLI-only UX and Phase 6 `releases-ci` module layout remain confirmable when starting their respective branches.

## Brand Commitments

- Name: **Git Tutor OS**
- Mentor persona: **Ducky** (calm, concise, encouraging Git mentor; never spoils the solution even when begged)
- No existing external logo or press assets; do not fabricate testimonials, metrics, or deployment claims.

## Evidence on Hand

- `ARCHITECTURE.md` — frontend feature-based layout, backend layered architecture, Docker profiles, Git Flow roadmap
- `openspec/specs/` — living specifications for `foundation-architecture`, `git-engine`, and `roadmap`
- `web/src/features/git-engine/` — pure immutable TypeScript Git engine with 19 passing unit tests
- `agent/src/ducky_agent/` — layered Python scaffold with 19 passing stdlib unit tests

## Product Principles

1. **Make Git state visible:** Always connect commands to the working directory, staging index, `HEAD`, refs, and commit DAG.
2. **Teach by nudging, not spoiling:** Climb the 4-step hint ladder instead of giving full answers immediately.
3. **Safe experimentation:** Every command, conflict, hard reset, bisect, and rollback runs deterministically in-browser so mistakes become lessons.
4. **Grounded in real workflows:** Prioritize real team practices (PRs, branch protection, tags, SemVer, CI/CD releases, Render rollbacks, hotfixes, and forks) over toy puzzles.
5. **Ship cleanly one slice at a time:** One Git Flow branch, one OpenSpec change, and verified quality gates per milestone.

## Accessibility & Inclusion

- Keyboard-first usability for terminal history (`↑`/`↓`), accepting ghost-text suggestions (`Tab`), and navigating labs and panels.
- Accessible color contrast (≥4.5:1 for body and placeholder text) and clear text/shape labels alongside color for branches, tags, conflicts, and pass/fail checks.
