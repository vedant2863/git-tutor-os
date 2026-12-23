import { executeCommand } from "../../../git-engine/lib/execute.ts";
import { createEmptyRepo, createInitializedRepo } from "../../../git-engine/lib/state.ts";
import type { GitRepoState } from "../../../git-engine/types.ts";
import type { GitLabDefinition } from "../../types.ts";

function runSetup(initial: GitRepoState, commands: readonly string[]): GitRepoState {
  let state = initial;
  for (const cmd of commands) {
    state = executeCommand(state, cmd).nextState;
  }
  return state;
}

export const LABS_PHASES_1_3: readonly GitLabDefinition[] = [
  {
    id: "phase-1-fundamentals",
    phase: 1,
    roadmapStatus: "covered",
    title: "Fundamentals: First Commit & DAG",
    difficulty: "basic",
    summary: "Initialize a repository, stage notes.md, and move main forward with your first commit.",
    goal: "Turn an untracked file into a committed snapshot on the DAG and verify a clean working tree.",
    conceptNotes:
      "Git tracks work across three zones: Working Directory -> Staging Index -> Repository History (DAG). Each commit advances the active branch pointer.",
    objectives: [
      "Initialize the repository with git init",
      "Stage notes.md into the staging index",
      "Create your first commit on main",
    ],
    commandFamilies: ["git init", "git status", "git add", "git commit"],
    hintLadder: {
      guidingQuestion: "Which zone holds changes right before Git records a commit snapshot?",
      conceptName: "Three-zone model (Working Directory, Staging Index, HEAD)",
      workflowIdea: "Initialize the repo, stage notes.md, and commit it with a descriptive message.",
      singleCommand: "git init",
    },
    createInitialState: () =>
      createEmptyRepo({
        workingDir: {
          "notes.md": "# Git Notes\nLearning the DAG and branch pointers.\n",
        },
      }),
    checks: [
      {
        id: "repo-init",
        label: "Repository is initialized",
        evaluate: (state) => ({
          id: "repo-init",
          label: "Repository is initialized",
          passed: state.initialized,
          detail: state.initialized
            ? "Initialized cleanly."
            : "Run 'git init' to initialize the repository.",
        }),
      },
      {
        id: "has-commit",
        label: "At least one commit exists on main",
        evaluate: (state) => {
          const count = Object.keys(state.commits).length;
          return {
            id: "has-commit",
            label: "At least one commit exists on main",
            passed: count >= 1 && Boolean(state.refs.branches.main),
            detail:
              count >= 1
                ? `${count} commit(s) recorded in history.`
                : "Stage notes.md and create a commit with 'git commit -m \"...\"'.",
          };
        },
      },
      {
        id: "notes-committed",
        label: "notes.md is committed in HEAD",
        evaluate: (state) => {
          const headTree = state.refs.headCommit
            ? state.commits[state.refs.headCommit]?.tree ?? {}
            : {};
          const passed = Object.hasOwn(headTree, "notes.md");
          return {
            id: "notes-committed",
            label: "notes.md is committed in HEAD",
            passed,
            detail: passed
              ? "notes.md is safely recorded in HEAD."
              : "Stage notes.md with 'git add notes.md' and commit it.",
          };
        },
      },
    ],
  },
  {
    id: "phase-2-branch-sync",
    phase: 2,
    roadmapStatus: "mostly_covered",
    title: "Branching, Remotes & Fast-Forward Merge",
    difficulty: "basic",
    summary: "Fetch origin/main updates, integrate them on main, and push a feature branch with upstream tracking.",
    goal: "Practice remote-tracking refs (origin/main), git pull, and branching workflows.",
    conceptNotes:
      "git fetch updates remote-tracking refs like origin/main without changing your local branch. git pull combines fetch + integrate.",
    objectives: [
      "Pull the new commit from origin/main into main",
      "Create and switch to feature/navbar",
      "Push feature/navbar to origin with -u tracking",
    ],
    commandFamilies: ["git fetch", "git pull", "git switch -c", "git push -u"],
    hintLadder: {
      guidingQuestion: "How do you inspect vs. integrate commits that already exist on origin/main?",
      conceptName: "Remote-tracking branches (origin/main) and upstream tracking",
      workflowIdea: "Pull origin/main first, branch off main into feature/navbar, then push it with -u.",
      singleCommand: "git pull origin main",
    },
    createInitialState: () => {
      let state = runSetup(createInitializedRepo(), [
        "git remote add origin https://example.com/team/git-tutor-os.git",
        'echo "v1" > app.txt',
        "git add app.txt",
        'git commit -m "chore: initial app"',
        "git push -u origin main",
      ]);
      // Simulate teammate advancing origin/main
      const baseHash = state.refs.headCommit!;
      const teammateHash = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
      state = {
        ...state,
        commits: {
          ...state.commits,
          [teammateHash]: {
            hash: teammateHash,
            shortHash: teammateHash.slice(0, 7),
            message: "feat: teammate update on origin",
            parents: [baseHash],
            author: "Teammate <team@gittutor.local>",
            timestamp: 1700009999000,
            tree: { "app.txt": "v1\n", "team.txt": "hello from origin\n" },
          },
        },
        remotes: {
          ...state.remotes,
          origin: {
            ...state.remotes.origin,
            branches: {
              ...state.remotes.origin.branches,
              main: teammateHash,
            },
          },
        },
      };
      return state;
    },
    checks: [
      {
        id: "main-synced",
        label: "Local main includes teammate commit from origin/main",
        evaluate: (state) => {
          const originMain = state.remotes.origin?.branches.main;
          const mainTree = state.refs.branches.main
            ? state.commits[state.refs.branches.main]?.tree ?? {}
            : {};
          const passed =
            state.refs.branches.main === originMain || Object.hasOwn(mainTree, "team.txt");
          return {
            id: "main-synced",
            label: "Local main includes teammate commit from origin/main",
            passed,
            detail: passed
              ? "Local main is synced with origin/main."
              : "Run 'git pull origin main' to integrate the commit from origin.",
          };
        },
      },
      {
        id: "feature-pushed",
        label: "feature/navbar branch exists locally and on origin",
        evaluate: (state) => {
          const local = Object.hasOwn(state.refs.branches, "feature/navbar");
          const remote = Object.hasOwn(
            state.remotes.origin?.branches ?? {},
            "feature/navbar",
          );
          return {
            id: "feature-pushed",
            label: "feature/navbar branch exists locally and on origin",
            passed: local && remote,
            detail:
              local && remote
                ? "feature/navbar is pushed to origin."
                : "Create 'feature/navbar' and run 'git push -u origin feature/navbar'.",
          };
        },
      },
    ],
  },
  {
    id: "phase-3-worktrees",
    phase: 3,
    roadmapStatus: "covered",
    title: "Git Worktrees & Stale Metadata Cleanup",
    difficulty: "intermediate",
    summary: "Create a linked worktree for a hotfix branch and prune the stale worktree entry.",
    goal: "Practice managing multiple working directories that share one commit history.",
    conceptNotes:
      "Worktrees let you check out multiple branches simultaneously in separate folders sharing the same .git object store. Use 'git worktree prune' to remove stale entries.",
    objectives: [
      "Prune the stale /repo-stale worktree entry",
      "Add a new linked worktree at /repo-hotfix on branch hotfix",
    ],
    commandFamilies: ["git worktree list", "git worktree add", "git worktree prune"],
    hintLadder: {
      guidingQuestion: "Which worktree subcommand cleans up metadata whose directory no longer exists?",
      conceptName: "Worktree lifecycle (add, list, remove, prune)",
      workflowIdea: "Inspect worktrees with 'list', prune the stale entry, then add '/repo-hotfix' on branch 'hotfix'.",
      singleCommand: "git worktree prune",
    },
    createInitialState: () => {
      const state = runSetup(createInitializedRepo(), [
        'echo "service" > server.js',
        "git add server.js",
        'git commit -m "feat: starter server"',
      ]);
      const head = state.refs.headCommit!;
      return {
        ...state,
        refs: {
          ...state.refs,
          branches: { ...state.refs.branches, "old-exp": head },
        },
        worktrees: [
          ...state.worktrees,
          {
            path: "/repo-stale",
            branch: "old-exp",
            commitHash: head,
            detached: false,
            isMain: false,
            prunable: true,
          },
        ],
      };
    },
    checks: [
      {
        id: "stale-pruned",
        label: "Stale /repo-stale worktree is pruned",
        evaluate: (state) => {
          const exists = state.worktrees.some((wt) => wt.path === "/repo-stale");
          return {
            id: "stale-pruned",
            label: "Stale /repo-stale worktree is pruned",
            passed: !exists,
            detail: !exists
              ? "Stale worktree metadata cleaned up."
              : "Run 'git worktree prune' to remove stale metadata.",
          };
        },
      },
      {
        id: "hotfix-added",
        label: "Linked worktree /repo-hotfix created on branch hotfix",
        evaluate: (state) => {
          const found = state.worktrees.some(
            (wt) => wt.path === "/repo-hotfix" && wt.branch === "hotfix",
          );
          return {
            id: "hotfix-added",
            label: "Linked worktree /repo-hotfix created on branch hotfix",
            passed: found,
            detail: found
              ? "/repo-hotfix is active on branch hotfix."
              : "Run 'git worktree add -b hotfix /repo-hotfix'.",
          };
        },
      },
    ],
  },
];
