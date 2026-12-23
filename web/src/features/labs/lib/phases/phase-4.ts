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

function hasConflictMarkers(content: string | undefined): boolean {
  if (!content) return false;
  return (
    content.includes("<<<<<<<") ||
    content.includes("=======") ||
    content.includes(">>>>>>>")
  );
}

export const LABS_PHASE_4: readonly GitLabDefinition[] = [
  {
    id: "phase-4-rebase-demo",
    phase: 4,
    roadmapStatus: "in_progress",
    title: "Active Exercise: Rebase Conflict in rebase-demo.txt",
    difficulty: "intermediate",
    summary: "Resume your paused rebase conflict in rebase-demo.txt, stage the fix, and finish the rebase cleanly.",
    goal: "Resolve the conflict markers in rebase-demo.txt, run 'git add rebase-demo.txt', and run 'git rebase --continue' (or practice --skip / --abort).",
    conceptNotes:
      "During a rebase conflict, HEAD is temporarily detached at the replayed target tip. Once you remove the conflict markers and stage the file, 'git rebase --continue' commits the resolved snapshot and moves your branch pointer forward.",
    objectives: [
      "Open rebase-demo.txt in the Conflict Editor and remove all conflict markers",
      "Stage the resolved file with git add rebase-demo.txt",
      "Finish the paused rebase with git rebase --continue",
    ],
    commandFamilies: [
      "git status",
      "git add rebase-demo.txt",
      "git rebase --continue",
      "git rebase --skip",
      "git rebase --abort",
    ],
    hintLadder: {
      guidingQuestion: "Why is HEAD detached right now, and which three markers inside rebase-demo.txt must be removed?",
      conceptName: "Paused rebase conflict state & marker resolution",
      workflowIdea: "Keep your desired text in rebase-demo.txt, save it, stage it with git add, then continue the rebase.",
      singleCommand: "git rebase --continue",
    },
    createInitialState: () =>
      runSetup(createInitializedRepo(), [
        'echo "Rebase demo: initial shared line" > rebase-demo.txt',
        "git add rebase-demo.txt",
        'git commit -m "chore: add rebase-demo.txt"',
        "git switch -c feat/rebase-practice",
        'echo "Rebase demo: feature branch wording" > rebase-demo.txt',
        "git add rebase-demo.txt",
        'git commit -m "feat: update rebase-demo.txt on feature"',
        "git switch main",
        'echo "Rebase demo: main branch wording" > rebase-demo.txt',
        "git add rebase-demo.txt",
        'git commit -m "fix: update rebase-demo.txt on main"',
        "git switch feat/rebase-practice",
        "git rebase main",
      ]),
    checks: [
      {
        id: "markers-removed",
        label: "Conflict markers removed from rebase-demo.txt",
        evaluate: (state) => {
          const content = state.workingDir["rebase-demo.txt"];
          const clean = Boolean(content) && !hasConflictMarkers(content);
          return {
            id: "markers-removed",
            label: "Conflict markers removed from rebase-demo.txt",
            passed: clean,
            detail: clean
              ? "rebase-demo.txt has clean resolved content."
              : "Resolve <<<<<<< / ======= / >>>>>>> in rebase-demo.txt and save.",
          };
        },
      },
      {
        id: "no-active-conflict",
        label: "Paused rebase completed cleanly",
        evaluate: (state) => ({
          id: "no-active-conflict",
          label: "Paused rebase completed cleanly",
          passed: state.conflict === null && state.conflictFiles.length === 0,
          detail:
            state.conflict === null
              ? "Rebase finished with no pending conflicts."
              : "Run 'git add rebase-demo.txt' then 'git rebase --continue'.",
        }),
      },
      {
        id: "rebased-onto-main",
        label: "feat/rebase-practice is back as active branch on top of main",
        evaluate: (state) => {
          const onBranch =
            !state.refs.detached &&
            state.refs.headBranch === "feat/rebase-practice";
          const passed =
            onBranch &&
            state.meta.rebasedBranches.includes("feat/rebase-practice");
          return {
            id: "rebased-onto-main",
            label: "feat/rebase-practice is back as active branch on top of main",
            passed,
            detail: passed
              ? "feat/rebase-practice is cleanly rebased onto main."
              : "Complete the rebase so HEAD returns to feat/rebase-practice.",
          };
        },
      },
    ],
  },
  {
    id: "phase-4-add-add-conflict",
    phase: 4,
    roadmapStatus: "in_progress",
    title: "Add/Add Merge Conflict Resolution",
    difficulty: "intermediate",
    summary: "Merge a branch that created the same new file (config.json) with different content and resolve the add/add conflict.",
    goal: "Run 'git merge topic', resolve the CONFLICT (add/add) in config.json, stage it, and complete the merge commit.",
    conceptNotes:
      "An add/add conflict happens when neither side had a file at the merge base and both branches created the same path differently.",
    objectives: [
      "Run git merge topic to trigger CONFLICT (add/add) on config.json",
      "Resolve the conflict markers in config.json and save",
      "Stage config.json and finalize the merge commit",
    ],
    commandFamilies: ["git merge topic", "git add config.json", "git commit"],
    hintLadder: {
      guidingQuestion: "How does an add/add conflict differ from a regular content conflict?",
      conceptName: "CONFLICT (add/add) on newly created files",
      workflowIdea: "Merge topic, combine or choose config.json content, stage it, and commit the merge.",
      singleCommand: "git merge topic",
    },
    createInitialState: () =>
      runSetup(createInitializedRepo(), [
        'echo "root" > README.md',
        "git add README.md",
        'git commit -m "chore: initial commit"',
        "git switch -c topic",
        'echo "{ \\"env\\": \\"staging\\" }" > config.json',
        "git add config.json",
        'git commit -m "feat: add staging config"',
        "git switch main",
        'echo "{ \\"env\\": \\"production\\" }" > config.json',
        "git add config.json",
        'git commit -m "feat: add prod config"',
      ]),
    checks: [
      {
        id: "topic-merged",
        label: "topic merged into main via 3-way merge",
        evaluate: (state) => {
          const passed =
            state.conflict === null &&
            state.meta.mergedBranches.includes("topic");
          return {
            id: "topic-merged",
            label: "topic merged into main via 3-way merge",
            passed,
            detail: passed
              ? "topic merged cleanly after resolving add/add conflict."
              : "Run 'git merge topic', resolve config.json, stage, and commit.",
          };
        },
      },
      {
        id: "config-clean",
        label: "config.json is clean with no conflict markers",
        evaluate: (state) => {
          const content = state.workingDir["config.json"];
          const passed = Boolean(content) && !hasConflictMarkers(content);
          return {
            id: "config-clean",
            label: "config.json is clean with no conflict markers",
            passed,
            detail: passed
              ? "config.json is clean."
              : "Remove conflict markers from config.json.",
          };
        },
      },
    ],
  },
  {
    id: "phase-4-squash-and-reflog",
    phase: 4,
    roadmapStatus: "in_progress",
    title: "Squash Rebase & Reflog Recovery",
    difficulty: "advanced",
    summary: "Practice rewriting history with squash rebase and recovering a dropped commit using git reflog.",
    goal: "Recover the lost commit listed in 'git reflog' after a hard reset so lost-work.txt returns to HEAD.",
    conceptNotes:
      "git reset --hard moves your branch pointer back, leaving old commits unreachable in the DAG — NOT immediately deleted. git reflog tracks where HEAD pointed so you can recover them.",
    objectives: [
      "Run git reflog to locate the dropped commit hash",
      "Recover it onto main using git reset --hard <hash> (or a recovery branch)",
    ],
    commandFamilies: ["git reflog", "git reset --hard", "git switch -c"],
    hintLadder: {
      guidingQuestion: "Where does Git keep a local journal of every commit HEAD previously pointed to?",
      conceptName: "Reflog safety net for unreachable commits",
      workflowIdea: "Run 'git reflog', spot the hash of 'feat: important work', and reset HEAD back to that hash.",
      singleCommand: "git reflog",
    },
    createInitialState: () =>
      runSetup(createInitializedRepo(), [
        'echo "base" > app.txt',
        "git add app.txt",
        'git commit -m "chore: initial app"',
        'echo "critical logic" > lost-work.txt',
        "git add lost-work.txt",
        'git commit -m "feat: important work"',
        "git reset --hard HEAD~1",
      ]),
    checks: [
      {
        id: "lost-work-recovered",
        label: "lost-work.txt is back in HEAD",
        evaluate: (state) => {
          const headTree = state.refs.headCommit
            ? state.commits[state.refs.headCommit]?.tree ?? {}
            : {};
          const passed = Object.hasOwn(headTree, "lost-work.txt");
          return {
            id: "lost-work-recovered",
            label: "lost-work.txt is back in HEAD",
            passed,
            detail: passed
              ? "Recovered! lost-work.txt is safely back in HEAD."
              : "Check 'git reflog' and reset or branch back to the 'feat: important work' commit.",
          };
        },
      },
    ],
  },
];
