import { executeCommand } from "../../../git-engine/lib/execute.ts";
import { createInitializedRepo } from "../../../git-engine/lib/state.ts";
import type { GitRepoState } from "../../../git-engine/types.ts";
import type { GitLabDefinition } from "../../types.ts";

function runSetup(initial: GitRepoState, commands: readonly string[]): GitRepoState {
  let state = initial;
  for (const cmd of commands) {
    state = executeCommand(state, cmd).nextState;
  }
  return state;
}

export const LABS_PHASES_5_8: readonly GitLabDefinition[] = [
  {
    id: "phase-5-tags-semver",
    phase: 5,
    roadmapStatus: "planned",
    title: "Tags & Semantic Versioning (v1.0.0 -> v1.1.0)",
    difficulty: "intermediate",
    summary: "Create an annotated SemVer tag for a new feature release and push all tags to origin.",
    goal: "Tag the latest feature commit as annotated tag v1.1.0 and publish tags to origin.",
    conceptNotes:
      "Branches move forward as work progresses; tags stay pinned to an immutable commit. Use annotated tags (-a -m) for releases following SemVer: v1.0.0 -> v1.1.0 (feature) -> v1.1.1 (fix) -> v2.0.0 (breaking).",
    objectives: [
      "Inspect existing tag v1.0.0 with git tag -n",
      "Create annotated tag v1.1.0 with a release message",
      "Push tags to origin with git push origin --tags",
    ],
    commandFamilies: ["git tag -n", "git tag -a", "git show", "git push origin --tags"],
    hintLadder: {
      guidingQuestion: "Should a release version use a moving branch or an immutable annotated tag?",
      conceptName: "Annotated tags & Semantic Versioning (MAJOR.MINOR.PATCH)",
      workflowIdea: "Create an annotated v1.1.0 tag at HEAD, then push tags to origin.",
      singleCommand: 'git tag -a v1.1.0 -m "Add dashboard feature"',
    },
    createInitialState: () =>
      runSetup(createInitializedRepo(), [
        "git remote add origin https://example.com/team/app.git",
        'echo "v1" > app.ts',
        "git add app.ts",
        'git commit -m "feat: initial stable release"',
        'git tag -a v1.0.0 -m "First stable release"',
        "git push origin main",
        "git push origin --tags",
        'echo "dashboard" > dashboard.ts',
        "git add dashboard.ts",
        'git commit -m "feat: add analytics dashboard"',
      ]),
    checks: [
      {
        id: "tag-v110-annotated",
        label: "Annotated tag v1.1.0 exists locally",
        evaluate: (state) => {
          const obj = state.refs.tagObjects?.["v1.1.0"];
          const passed = Boolean(state.refs.tags["v1.1.0"] && obj?.annotated);
          return {
            id: "tag-v110-annotated",
            label: "Annotated tag v1.1.0 exists locally",
            passed,
            detail: passed
              ? "v1.1.0 annotated tag created."
              : "Run 'git tag -a v1.1.0 -m \"...\"'.",
          };
        },
      },
      {
        id: "tag-v110-pushed",
        label: "Tag v1.1.0 is pushed to origin",
        evaluate: (state) => {
          const passed = Boolean(state.remotes.origin?.tags?.["v1.1.0"]);
          return {
            id: "tag-v110-pushed",
            label: "Tag v1.1.0 is pushed to origin",
            passed,
            detail: passed
              ? "v1.1.0 published to origin."
              : "Run 'git push origin --tags' (or 'git push origin v1.1.0').",
          };
        },
      },
    ],
  },
  {
    id: "phase-6-releases-render",
    phase: 6,
    roadmapStatus: "planned",
    title: "GitHub Releases, Actions CI & Render Workflow",
    difficulty: "intermediate",
    summary: "Inspect .github/workflows/ci.yml and render.yaml, tag v1.2.0, and test the Releases & Render panel.",
    goal: "Prepare a release-ready tag v1.2.0 on a repo containing real GitHub Actions CI and Render config.",
    conceptNotes:
      "Tag-triggered CI/CD builds and tests once, creates a GitHub Release with changelog notes, and deploys the immutable version to Render. Rollbacks simply re-activate the previous tag.",
    objectives: [
      "Inspect .github/workflows/ci.yml and render.yaml in the file editor",
      "Create annotated tag v1.2.0 and push it to origin",
      "Open the Releases & Render panel to release, deploy, and practice rollback",
    ],
    commandFamilies: ["cat .github/workflows/ci.yml", "git tag -a", "git push origin --tags"],
    hintLadder: {
      guidingQuestion: "Which Git object gives GitHub Releases and Render a permanent version to deploy and roll back to?",
      conceptName: "Version-tagged CI/CD releases & Render rollbacks",
      workflowIdea: "Create annotated tag v1.2.0 and push tags to origin, then trigger the simulated release.",
      singleCommand: 'git tag -a v1.2.0 -m "Release v1.2.0"',
    },
    createInitialState: () =>
      runSetup(createInitializedRepo(), [
        "git remote add origin https://example.com/team/app.git",
        'echo "name: CI\non:\n  push:\n    tags: [v*]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - run: pnpm test" > .github/workflows/ci.yml',
        'echo "services:\n  - type: web\n    name: git-tutor-os\n    env: node" > render.yaml',
        "git add .github/workflows/ci.yml render.yaml",
        'git commit -m "chore(ci): add GitHub Actions and Render config"',
        'git tag -a v1.0.0 -m "Initial deploy"',
        "git push origin main",
        "git push origin --tags",
        'echo "export const version = 1.2;" > version.ts',
        "git add version.ts",
        'git commit -m "feat: bump app to 1.2"',
      ]),
    checks: [
      {
        id: "tag-v120-local",
        label: "Annotated tag v1.2.0 created",
        evaluate: (state) => {
          const passed = Boolean(state.refs.tagObjects?.["v1.2.0"]?.annotated);
          return {
            id: "tag-v120-local",
            label: "Annotated tag v1.2.0 created",
            passed,
            detail: passed
              ? "v1.2.0 is ready for GitHub Release."
              : "Run 'git tag -a v1.2.0 -m \"Release v1.2.0\"'.",
          };
        },
      },
      {
        id: "tag-v120-remote",
        label: "Tag v1.2.0 pushed to origin",
        evaluate: (state) => {
          const passed = Boolean(state.remotes.origin?.tags?.["v1.2.0"]);
          return {
            id: "tag-v120-remote",
            label: "Tag v1.2.0 pushed to origin",
            passed,
            detail: passed
              ? "Tag pushed to trigger CI/CD."
              : "Run 'git push origin --tags'.",
          };
        },
      },
    ],
  },
  {
    id: "phase-7-clean-stash-revert",
    phase: 7,
    roadmapStatus: "planned",
    title: "Advanced: Revert, Stash, Clean & .gitignore",
    difficulty: "advanced",
    summary: "Safely undo a buggy shared commit with revert, verify .gitignore, and remove untracked scratch files.",
    goal: "Revert the bad commit without rewriting history and clean untracked scratch files while preserving ignored logs.",
    conceptNotes:
      "Use 'git revert' on shared branches (adds a compensating commit) rather than 'git reset --hard' (rewrites history). Use 'git clean -fd' to clear untracked noise without touching '.gitignore'd files.",
    objectives: [
      "Revert HEAD with git revert HEAD",
      "Check why debug.log is ignored via git check-ignore -v debug.log",
      "Remove untracked temp.txt with git clean -fd (keeping debug.log)",
    ],
    commandFamilies: ["git revert", "git check-ignore -v", "git clean -n", "git clean -fd"],
    hintLadder: {
      guidingQuestion: "Why is git revert safer than git reset --hard when a commit is already shared with teammates?",
      conceptName: "Safe history reversal (revert vs reset) & git clean",
      workflowIdea: "Run 'git revert HEAD', then 'git clean -fd' to remove temp.txt while keeping debug.log ignored.",
      singleCommand: "git revert HEAD",
    },
    createInitialState: () =>
      runSetup(createInitializedRepo(), [
        'echo "*.log" > .gitignore',
        'echo "stable" > app.ts',
        "git add .gitignore app.ts",
        'git commit -m "chore: baseline"',
        'echo "broken change" > bad.ts',
        "git add bad.ts",
        'git commit -m "feat: accidental broken commit"',
        'echo "noise" > debug.log',
        'echo "scratch" > temp.txt',
      ]),
    checks: [
      {
        id: "bad-reverted",
        label: "Broken commit reverted cleanly",
        evaluate: (state) => {
          const passed = state.meta.revertedCommits.length > 0;
          return {
            id: "bad-reverted",
            label: "Broken commit reverted cleanly",
            passed,
            detail: passed
              ? "Revert commit recorded safely."
              : "Run 'git revert HEAD'.",
          };
        },
      },
      {
        id: "temp-cleaned-log-kept",
        label: "temp.txt cleaned while ignored debug.log preserved",
        evaluate: (state) => {
          const tempGone = !Object.hasOwn(state.workingDir, "temp.txt");
          const logKept = Object.hasOwn(state.workingDir, "debug.log");
          return {
            id: "temp-cleaned-log-kept",
            label: "temp.txt cleaned while ignored debug.log preserved",
            passed: tempGone && logKept,
            detail:
              tempGone && logKept
                ? "Untracked file removed; ignored file intact."
                : "Run 'git clean -fd' (do NOT pass -x).",
          };
        },
      },
    ],
  },
  {
    id: "phase-7-bisect-submodule-fsck",
    phase: 7,
    roadmapStatus: "planned",
    title: "Advanced: Bisect, Submodules & Repo Maintenance",
    difficulty: "advanced",
    summary: "Run git bisect to pinpoint a regression, add a submodule, and inspect unreachable objects with fsck.",
    goal: "Identify the regression commit using binary search ('git bisect') and register a submodule.",
    conceptNotes:
      "git bisect finds the exact introducing commit in O(log n) steps. Submodules pin an external repo path in .gitmodules. git fsck finds dangling commits.",
    objectives: [
      "Run git bisect start, mark HEAD bad, and mark the root commit good",
      "Reset bisect after identifying the bad commit",
      "Register a submodule under libs/ui",
    ],
    commandFamilies: ["git bisect", "git submodule add", "git fsck", "git gc"],
    hintLadder: {
      guidingQuestion: "How can Git locate a bug across many commits in logarithmic steps?",
      conceptName: "Binary search debugging (git bisect) & submodules",
      workflowIdea: "Start bisect, mark HEAD bad and the first commit good, finish bisect, then add submodule libs/ui.",
      singleCommand: "git bisect start",
    },
    createInitialState: () =>
      runSetup(createInitializedRepo(), [
        'echo "v1" > app.ts',
        "git add app.ts",
        'git commit -m "chore: good baseline"',
        'echo "v2" > app.ts',
        "git add app.ts",
        'git commit -m "feat: regression introduced"',
      ]),
    checks: [
      {
        id: "bisect-found",
        label: "Culprit commit identified via git bisect",
        evaluate: (state) => {
          const passed = state.meta.bisectCulprit !== null;
          return {
            id: "bisect-found",
            label: "Culprit commit identified via git bisect",
            passed,
            detail: passed
              ? "Bisect pinpointed the regression commit."
              : "Run 'git bisect start', 'git bisect bad', and 'git bisect good HEAD~1'.",
          };
        },
      },
      {
        id: "submodule-added",
        label: "Submodule added under libs/ui",
        evaluate: (state) => {
          const passed = Boolean(state.submodules?.["libs/ui"]);
          return {
            id: "submodule-added",
            label: "Submodule added under libs/ui",
            passed,
            detail: passed
              ? "Submodule libs/ui registered in .gitmodules."
              : "Run 'git submodule add https://example.com/ui.git libs/ui'.",
          };
        },
      },
    ],
  },
  {
    id: "phase-8-team-pr-fork",
    phase: 8,
    roadmapStatus: "planned",
    title: "Team Workflow: Protected main, PR & Fork/Upstream",
    difficulty: "advanced",
    summary: "Sync from upstream, avoid direct pushes to protected main, and push a feature branch ready for Pull Request.",
    goal: "Experience branch protection on origin/main, fetch upstream, and push a feature branch for PR review.",
    conceptNotes:
      "In real teams, main is protected — direct pushes fail (GH006). Contributors sync with 'upstream', create a short-lived feature branch, push it to 'origin', and open a Pull Request for review.",
    objectives: [
      "Fetch from upstream remote",
      "Create branch feature/profile and push it to origin (main is protected)",
    ],
    commandFamilies: ["git remote -v", "git fetch upstream", "git switch -c", "git push -u origin"],
    hintLadder: {
      guidingQuestion: "When origin/main is protected against direct pushes, what branch should carry your changes?",
      conceptName: "Protected branches, PR workflow & fork/upstream sync",
      workflowIdea: "Run 'git fetch upstream', create branch 'feature/profile', and push it to origin.",
      singleCommand: "git fetch upstream",
    },
    createInitialState: () =>
      runSetup(
        createInitializedRepo({
          remotes: {
            origin: {
              name: "origin",
              url: "https://example.com/you/git-tutor-os.git",
              branches: {},
              protectedBranches: ["main"],
            },
            upstream: {
              name: "upstream",
              url: "https://example.com/org/git-tutor-os.git",
              branches: {},
            },
          },
        }),
        [
          'echo "core" > app.ts',
          "git add app.ts",
          'git commit -m "chore: baseline"',
          "git switch -c seed-push",
          "git push origin seed-push",
          "git switch main",
          "git branch -D seed-push",
        ],
      ),
    checks: [
      {
        id: "upstream-fetched",
        label: "Fetched latest refs from upstream remote",
        evaluate: (state) => {
          const passed = Boolean(state.remotes.upstream?.lastFetch);
          return {
            id: "upstream-fetched",
            label: "Fetched latest refs from upstream remote",
            passed,
            detail: passed
              ? "upstream remote fetched."
              : "Run 'git fetch upstream'.",
          };
        },
      },
      {
        id: "pr-branch-pushed",
        label: "feature/profile pushed to origin for PR review",
        evaluate: (state) => {
          const passed = Boolean(state.remotes.origin?.branches["feature/profile"]);
          return {
            id: "pr-branch-pushed",
            label: "feature/profile pushed to origin for PR review",
            passed,
            detail: passed
              ? "feature/profile ready for Pull Request review."
              : "Create branch 'feature/profile' and push it with 'git push -u origin feature/profile'.",
          };
        },
      },
    ],
  },
  {
    id: "phase-8-release-hotfix",
    phase: 8,
    roadmapStatus: "planned",
    title: "Team Workflow: Release Branch & Hotfix Backport",
    difficulty: "advanced",
    summary: "Branch hotfix/security from release v1.0.0, commit the patch, and cherry-pick it onto main.",
    goal: "Fix an urgent production bug on hotfix/security and cherry-pick the fix commit back into main.",
    conceptNotes:
      "Hotfix workflows isolate urgent production patches on a dedicated branch off the release tag, ship a patch release (v1.0.1), and cherry-pick or merge the fix back onto main/develop.",
    objectives: [
      "Switch to main and cherry-pick the hotfix commit from hotfix/security",
      "Tag the patched release as v1.0.1",
    ],
    commandFamilies: ["git switch main", "git cherry-pick hotfix/security", "git tag -a v1.0.1"],
    hintLadder: {
      guidingQuestion: "How do you apply one specific hotfix commit onto main without merging unrelated release work?",
      conceptName: "Hotfix isolation & cherry-pick backport",
      workflowIdea: "Cherry-pick 'hotfix/security' onto main, then create annotated tag v1.0.1.",
      singleCommand: "git cherry-pick hotfix/security",
    },
    createInitialState: () =>
      runSetup(createInitializedRepo(), [
        'echo "v1.0" > auth.ts',
        "git add auth.ts",
        'git commit -m "feat: release auth v1.0"',
        'git tag -a v1.0.0 -m "v1.0.0"',
        "git switch -c hotfix/security",
        'echo "v1.0.1-patched" > auth.ts',
        "git add auth.ts",
        'git commit -m "fix: patch token check"',
        "git switch main",
        'echo "next feature" > next.ts',
        "git add next.ts",
        'git commit -m "feat: ongoing main work"',
      ]),
    checks: [
      {
        id: "hotfix-cherry-picked",
        label: "Hotfix commit cherry-picked onto main",
        evaluate: (state) => {
          const passed = state.meta.cherryPickedCommits.length > 0;
          return {
            id: "hotfix-cherry-picked",
            label: "Hotfix commit cherry-picked onto main",
            passed,
            detail: passed
              ? "Security patch applied to main."
              : "Run 'git cherry-pick hotfix/security' while on main.",
          };
        },
      },
      {
        id: "patch-tagged",
        label: "Patch release tag v1.0.1 created",
        evaluate: (state) => {
          const passed = Boolean(state.refs.tags["v1.0.1"]);
          return {
            id: "patch-tagged",
            label: "Patch release tag v1.0.1 created",
            passed,
            detail: passed
              ? "v1.0.1 patch release tagged."
              : "Run 'git tag -a v1.0.1 -m \"Security patch\"'.",
          };
        },
      },
    ],
  },
];
