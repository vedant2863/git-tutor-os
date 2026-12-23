import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { executeCommand } from "../../git-engine/lib/execute.ts";
import type { GitRepoState } from "../../git-engine/types.ts";
import { ALL_LABS, DEFAULT_LAB_ID, getDefaultLab, getLabById } from "../lib/catalog.ts";
import { evaluateLab } from "../lib/evaluator.ts";

function run(state: GitRepoState, commands: readonly string[]): GitRepoState {
  let current = state;
  for (const cmd of commands) {
    const res = executeCommand(current, cmd);
    assert.equal(
      res.ok,
      true,
      `Expected '${cmd}' to succeed, got stderr=${res.stderr} stdout=${res.stdout}`,
    );
    current = res.nextState;
  }
  return current;
}

describe("labs catalog (Phases 1-4) and evaluator", () => {
  it("defaults directly to the active paused rebase conflict in rebase-demo.txt", () => {
    const def = getDefaultLab();
    assert.equal(def.id, DEFAULT_LAB_ID);
    assert.equal(def.phase, 4);
    assert.equal(def.roadmapStatus, "in_progress");

    const state = def.createInitialState();
    assert.equal(state.conflict?.operation, "rebase");
    assert.deepEqual(state.conflictFiles, ["rebase-demo.txt"]);
    assert.match(state.workingDir["rebase-demo.txt"], /<<<<<<< HEAD/);
    assert.match(state.workingDir["rebase-demo.txt"], /=======/);
    assert.match(state.workingDir["rebase-demo.txt"], />>>>>>>/);

    // Verify Phases 1-3 carry expected review statuses
    assert.equal(getLabById("phase-1-fundamentals")?.roadmapStatus, "covered");
    assert.equal(getLabById("phase-2-branch-sync")?.roadmapStatus, "mostly_covered");
    assert.equal(getLabById("phase-3-worktrees")?.roadmapStatus, "covered");
  });

  it("ensures every lab fails checks initially", () => {
    for (const lab of ALL_LABS) {
      const state = lab.createInitialState();
      const summary = evaluateLab(lab, state);
      assert.equal(
        summary.allPassed,
        false,
        `Lab '${lab.id}' should not pass on initial state`,
      );
    }
  });

  it("solves Phase 1, 2, and 3 labs cleanly", () => {
    const lab1 = getLabById("phase-1-fundamentals")!;
    const solved1 = run(lab1.createInitialState(), [
      "git init",
      "git add notes.md",
      'git commit -m "docs: add initial notes"',
    ]);
    assert.equal(evaluateLab(lab1, solved1).allPassed, true);

    const lab2 = getLabById("phase-2-branch-sync")!;
    const solved2 = run(lab2.createInitialState(), [
      "git pull origin main",
      "git switch -c feature/navbar",
      "git push -u origin feature/navbar",
    ]);
    assert.equal(evaluateLab(lab2, solved2).allPassed, true);

    const lab3 = getLabById("phase-3-worktrees")!;
    const solved3 = run(lab3.createInitialState(), [
      "git worktree prune",
      "git worktree add -b hotfix /repo-hotfix",
    ]);
    assert.equal(evaluateLab(lab3, solved3).allPassed, true);
  });

  it("solves Phase 4 rebase-demo.txt, add/add conflict, and reflog recovery labs", () => {
    // Lab 4.1: paused rebase conflict in rebase-demo.txt
    const rebaseLab = getLabById("phase-4-rebase-demo")!;
    let state = rebaseLab.createInitialState();
    state = {
      ...state,
      workingDir: {
        ...state.workingDir,
        "rebase-demo.txt": "Rebase demo: combined final wording\n",
      },
    };
    state = run(state, ["git add rebase-demo.txt", "git rebase --continue"]);
    assert.equal(evaluateLab(rebaseLab, state).allPassed, true);

    // Lab 4.2: add/add conflict on config.json
    const addAddLab = getLabById("phase-4-add-add-conflict")!;
    let addState = addAddLab.createInitialState();
    const conflictRes = executeCommand(addState, "git merge topic");
    assert.equal(conflictRes.ok, false);
    assert.match(conflictRes.stdout, /CONFLICT \(add\/add\)/);
    addState = {
      ...conflictRes.nextState,
      workingDir: {
        ...conflictRes.nextState.workingDir,
        "config.json": '{ "env": "merged" }\n',
      },
    };
    addState = run(addState, [
      "git add config.json",
      'git commit -m "merge: resolve config.json add/add conflict"',
    ]);
    assert.equal(evaluateLab(addAddLab, addState).allPassed, true);

    // Lab 4.3: recover dropped commit via reflog
    const reflogLab = getLabById("phase-4-squash-and-reflog")!;
    const reflogInit = reflogLab.createInitialState();
    const reflogOut = executeCommand(reflogInit, "git reflog").stdout;
    const lostLine = reflogOut
      .split("\n")
      .find((line) => line.includes("feat: important work"));
    assert.ok(lostLine, "Expected reflog to list dropped commit");
    const hash = lostLine.split(" ")[0];
    const recovered = run(reflogInit, [`git reset --hard ${hash}`]);
    assert.equal(evaluateLab(reflogLab, recovered).allPassed, true);
  });
});
