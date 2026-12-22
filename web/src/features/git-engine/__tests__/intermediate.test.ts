import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { executeCommand } from "../lib/execute.ts";
import { walkHistory } from "../lib/refs.ts";
import { createInitializedRepo } from "../lib/state.ts";
import type { GitRepoState } from "../types.ts";

function run(state: GitRepoState, command: string) {
  const before = structuredClone(state);
  const res = executeCommand(state, command);
  assert.deepEqual(
    state,
    before,
    `input state must never be mutated by: ${command}`,
  );
  return res;
}

function runOk(state: GitRepoState, command: string): GitRepoState {
  const res = run(state, command);
  assert.equal(res.ok, true, `expected ok for "${command}", stderr: ${res.stderr}, stdout: ${res.stdout}`);
  return res.nextState;
}

function initBaseRepo(): GitRepoState {
  let state = createInitializedRepo();
  state = runOk(state, 'echo "line 1" > shared.txt');
  state = runOk(state, "git add .");
  state = runOk(state, 'git commit -m "base commit"');
  return state;
}

describe("git-engine intermediate history & stash commands", () => {
  it("performs fast-forward merge and --no-ff merge", () => {
    let state = initBaseRepo();
    state = runOk(state, "git switch -c feat");
    state = runOk(state, 'echo "feature" > feat.txt');
    state = runOk(state, "git add .");
    state = runOk(state, 'git commit -m "add feat"');
    const featTip = state.refs.headCommit!;

    state = runOk(state, "git switch main");
    const ffRes = run(state, "git merge feat");
    assert.equal(ffRes.ok, true);
    assert.match(ffRes.stdout, /Fast-forward/);
    assert.equal(ffRes.nextState.refs.headCommit, featTip);
    assert.equal(ffRes.nextState.meta.lastMergeType, "fast-forward");
    assert.ok(ffRes.nextState.meta.mergedBranches.includes("feat"));

    // --no-ff creates a 2-parent merge commit even when fast-forward is possible
    state = initBaseRepo();
    state = runOk(state, "git switch -c topic");
    state = runOk(state, 'echo "topic" > topic.txt');
    state = runOk(state, "git add .");
    state = runOk(state, 'git commit -m "topic work"');
    const topicTip = state.refs.headCommit!;

    state = runOk(state, "git switch main");
    const mainBefore = state.refs.headCommit!;
    const noFfRes = run(state, 'git merge --no-ff topic -m "Merge topic"');
    assert.equal(noFfRes.ok, true);
    assert.equal(noFfRes.nextState.meta.lastMergeType, "no-ff");
    const mergeCommit = noFfRes.nextState.commits[noFfRes.nextState.refs.headCommit!];
    assert.deepEqual(mergeCommit.parents, [mainBefore, topicTip]);
    assert.equal(mergeCommit.message, "Merge topic");
  });

  it("performs clean 3-way merge and rejects --ff-only on diverged branches", () => {
    let state = initBaseRepo();
    state = runOk(state, "git switch -c side");
    state = runOk(state, 'echo "side" > side.txt');
    state = runOk(state, "git add .");
    state = runOk(state, 'git commit -m "side commit"');

    state = runOk(state, "git switch main");
    state = runOk(state, 'echo "main" > main.txt');
    state = runOk(state, "git add .");
    state = runOk(state, 'git commit -m "main commit"');

    const ffOnly = run(state, "git merge --ff-only side");
    assert.equal(ffOnly.ok, false);
    assert.match(ffOnly.stderr, /Not possible to fast-forward/);

    const mergeRes = run(state, "git merge side");
    assert.equal(mergeRes.ok, true);
    assert.equal(mergeRes.nextState.meta.lastMergeType, "three-way");
    assert.equal(run(mergeRes.nextState, "cat side.txt").stdout, "side\n");
    assert.equal(run(mergeRes.nextState, "cat main.txt").stdout, "main\n");
    assert.equal(
      mergeRes.nextState.commits[mergeRes.nextState.refs.headCommit!].parents.length,
      2,
    );
  });

  it("emits conflict markers and resolves via edit, git add, and git commit (plus --abort)", () => {
    let state = initBaseRepo();
    state = runOk(state, "git switch -c conflict-branch");
    state = runOk(state, 'echo "branch version" > shared.txt');
    state = runOk(state, "git add shared.txt");
    state = runOk(state, 'git commit -m "branch edit"');

    state = runOk(state, "git switch main");
    state = runOk(state, 'echo "main version" > shared.txt');
    state = runOk(state, "git add shared.txt");
    state = runOk(state, 'git commit -m "main edit"');

    const conflictRes = run(state, "git merge conflict-branch");
    assert.equal(conflictRes.ok, false);
    assert.match(conflictRes.stdout, /CONFLICT/);
    assert.deepEqual(conflictRes.nextState.conflictFiles, ["shared.txt"]);
    const conflictedText = conflictRes.nextState.workingDir["shared.txt"];
    assert.match(conflictedText, /<<<<<<< HEAD/);
    assert.match(conflictedText, /=======/);
    assert.match(conflictedText, />>>>>>> conflict-branch/);
    assert.match(run(conflictRes.nextState, "git status -s").stdout, /UU shared\.txt/);

    // Cannot commit while unmerged
    assert.equal(run(conflictRes.nextState, 'git commit -m "premature"').ok, false);

    // Verify merge --abort restores clean state
    const aborted = runOk(conflictRes.nextState, "git merge --abort");
    assert.equal(aborted.conflict, null);
    assert.deepEqual(aborted.conflictFiles, []);
    assert.equal(run(aborted, "cat shared.txt").stdout, "main version\n");

    // Re-trigger conflict, resolve by editing + git add + git commit
    let resolving = run(aborted, "git merge conflict-branch").nextState;
    resolving = runOk(resolving, 'echo "resolved version" > shared.txt');
    resolving = runOk(resolving, "git add shared.txt");
    assert.deepEqual(resolving.conflictFiles, []);
    assert.equal(resolving.meta.resolvedConflicts, 1);

    resolving = runOk(resolving, 'git commit -m "resolve merge conflict"');
    assert.equal(resolving.conflict, null);
    assert.equal(resolving.meta.lastMergeType, "three-way");
    assert.equal(run(resolving, "cat shared.txt").stdout, "resolved version\n");
    assert.equal(resolving.commits[resolving.refs.headCommit!].parents.length, 2);
  });

  it("rebases cleanly into linear history and supports conflict --continue, --abort, and squash", () => {
    // Clean linear rebase
    let state = initBaseRepo();
    state = runOk(state, "git switch -c feat");
    state = runOk(state, 'echo "f1" > f1.txt');
    state = runOk(state, "git add f1.txt");
    state = runOk(state, 'git commit -m "feat 1"');
    state = runOk(state, 'echo "f2" > f2.txt');
    state = runOk(state, "git add f2.txt");
    state = runOk(state, 'git commit -m "feat 2"');

    state = runOk(state, "git switch main");
    state = runOk(state, 'echo "m1" > m1.txt');
    state = runOk(state, "git add m1.txt");
    state = runOk(state, 'git commit -m "main 1"');
    const mainTip = state.refs.headCommit!;

    state = runOk(state, "git switch feat");
    state = runOk(state, "git rebase main");
    assert.equal(state.refs.headBranch, "feat");
    assert.ok(state.meta.rebasedBranches.includes("feat"));

    const history = walkHistory(state, state.refs.headCommit!);
    assert.deepEqual(
      history.map((c) => c.message),
      ["feat 2", "feat 1", "main 1", "base commit"],
    );
    for (const commit of history) {
      assert.ok(commit.parents.length <= 1, "rebased history must stay linear");
    }
    assert.equal(history[2].hash, mainTip);

    // Rebase squash (-i --squash)
    let sq = initBaseRepo();
    sq = runOk(sq, "git switch -c topic");
    sq = runOk(sq, 'echo "1" > t1.txt');
    sq = runOk(sq, "git add .");
    sq = runOk(sq, 'git commit -m "t1"');
    sq = runOk(sq, 'echo "2" > t2.txt');
    sq = runOk(sq, "git add .");
    sq = runOk(sq, 'git commit -m "t2"');

    sq = runOk(sq, "git switch main");
    sq = runOk(sq, 'echo "m" > m.txt');
    sq = runOk(sq, "git add .");
    sq = runOk(sq, 'git commit -m "m"');

    sq = runOk(sq, "git switch topic");
    const sqRes = run(sq, 'git rebase -i --squash main -m "squashed topic"');
    assert.equal(sqRes.ok, true);
    assert.equal(sqRes.nextState.meta.squashedCommits, 1);
    const sqHist = walkHistory(sqRes.nextState, sqRes.nextState.refs.headCommit!);
    assert.deepEqual(
      sqHist.map((c) => c.message),
      ["squashed topic", "m", "base commit"],
    );

    // Rebase conflict -> --abort and --continue
    let rc = initBaseRepo();
    rc = runOk(rc, "git switch -c work");
    rc = runOk(rc, 'echo "work line" > shared.txt');
    rc = runOk(rc, "git add shared.txt");
    rc = runOk(rc, 'git commit -m "work edit"');
    const origWorkHead = rc.refs.headCommit!;

    rc = runOk(rc, "git switch main");
    rc = runOk(rc, 'echo "main line" > shared.txt');
    rc = runOk(rc, "git add shared.txt");
    rc = runOk(rc, 'git commit -m "main edit"');
    const rcMainHead = rc.refs.headCommit!;

    rc = runOk(rc, "git switch work");
    const conflict = run(rc, "git rebase main");
    assert.equal(conflict.ok, false);
    assert.equal(conflict.nextState.conflict?.operation, "rebase");
    assert.match(conflict.nextState.workingDir["shared.txt"], /<<<<<<< HEAD/);

    const aborted = runOk(conflict.nextState, "git rebase --abort");
    assert.equal(aborted.conflict, null);
    assert.equal(aborted.refs.headBranch, "work");
    assert.equal(aborted.refs.headCommit, origWorkHead);

    let cont = run(aborted, "git rebase main").nextState;
    cont = runOk(cont, 'echo "combined line" > shared.txt');
    cont = runOk(cont, "git add shared.txt");
    cont = runOk(cont, "git rebase --continue");
    assert.equal(cont.conflict, null);
    assert.equal(cont.refs.headBranch, "work");
    assert.equal(cont.refs.detached, false);
    assert.equal(run(cont, "cat shared.txt").stdout, "combined line\n");
    assert.deepEqual(cont.commits[cont.refs.headCommit!].parents, [rcMainHead]);
  });

  it("supports cherry-pick and revert cleanly", () => {
    let state = initBaseRepo();
    state = runOk(state, "git switch -c feat");
    state = runOk(state, 'echo "pick me" > pick.txt');
    state = runOk(state, "git add pick.txt");
    state = runOk(state, 'git commit -m "pick commit"');
    const pickHash = state.refs.headCommit!;

    state = runOk(state, "git switch main");
    state = runOk(state, `git cherry-pick ${pickHash}`);
    assert.equal(run(state, "cat pick.txt").stdout, "pick me\n");
    assert.ok(state.meta.cherryPickedCommits.includes(pickHash));
    const pickedHash = state.refs.headCommit!;

    // Revert the cherry-picked commit
    state = runOk(state, `git revert ${pickedHash}`);
    assert.equal(Object.hasOwn(state.workingDir, "pick.txt"), false);
    assert.ok(state.meta.revertedCommits.includes(pickedHash));
    assert.match(state.commits[state.refs.headCommit!].message, /Revert/);
  });

  it("supports reset --soft, --mixed, --hard, and file unstage", () => {
    let state = initBaseRepo();
    const c1 = state.refs.headCommit!;
    state = runOk(state, 'echo "second" > second.txt');
    state = runOk(state, "git add second.txt");
    state = runOk(state, 'git commit -m "second commit"');
    const c2 = state.refs.headCommit!;

    // --soft moves HEAD, keeps stagingIndex and workingDir
    const soft = runOk(state, "git reset --soft HEAD~1");
    assert.equal(soft.refs.headCommit, c1);
    assert.equal(Object.hasOwn(soft.stagingIndex, "second.txt"), true);
    assert.equal(Object.hasOwn(soft.workingDir, "second.txt"), true);
    assert.equal(soft.meta.resetEvents.at(-1)?.mode, "soft");

    // --mixed moves HEAD and resets stagingIndex, keeps workingDir
    const mixed = runOk(state, "git reset --mixed HEAD~1");
    assert.equal(mixed.refs.headCommit, c1);
    assert.equal(Object.hasOwn(mixed.stagingIndex, "second.txt"), false);
    assert.equal(Object.hasOwn(mixed.workingDir, "second.txt"), true);
    assert.equal(mixed.meta.resetEvents.at(-1)?.mode, "mixed");

    // --hard moves HEAD, resets stagingIndex and workingDir, preserves commit object
    const hard = runOk(state, "git reset --hard HEAD~1");
    assert.equal(hard.refs.headCommit, c1);
    assert.equal(Object.hasOwn(hard.stagingIndex, "second.txt"), false);
    assert.equal(Object.hasOwn(hard.workingDir, "second.txt"), false);
    assert.ok(hard.commits[c2], "orphaned commit must remain in commits for reflog recovery");
    assert.equal(hard.meta.resetEvents.at(-1)?.mode, "hard");

    // Unstage specific file with `git reset HEAD <file>`
    let staged = runOk(state, 'echo "draft" > draft.txt');
    staged = runOk(staged, "git add draft.txt");
    staged = runOk(staged, "git reset HEAD draft.txt");
    assert.equal(Object.hasOwn(staged.stagingIndex, "draft.txt"), false);
    assert.equal(Object.hasOwn(staged.workingDir, "draft.txt"), true);
  });

  it("supports stash push, list, apply, pop, drop, and clear", () => {
    let state = initBaseRepo();
    state = runOk(state, 'echo "wip edit" > shared.txt');
    state = runOk(state, 'echo "untracked" > extra.txt');

    state = runOk(state, 'git stash push -m "work in progress"');
    assert.equal(run(state, "cat shared.txt").stdout, "line 1\n");
    assert.equal(Object.hasOwn(state.workingDir, "extra.txt"), true);
    assert.match(run(state, "git stash list").stdout, /stash@\{0\}: On main: work in progress/);

    state = runOk(state, "git stash pop");
    assert.equal(run(state, "cat shared.txt").stdout, "wip edit\n");
    assert.equal(state.stash.length, 0);

    // Push two stashes (including -u), drop index 0, verify reindex, then clear
    state = runOk(state, 'git stash push -u -m "first"');
    state = runOk(state, 'echo "second wip" > shared.txt');
    state = runOk(state, 'git stash push -m "second"');
    assert.equal(state.stash.length, 2);

    state = runOk(state, "git stash drop stash@{0}");
    assert.equal(state.stash.length, 1);
    assert.match(run(state, "git stash list").stdout, /stash@\{0\}: On main: first/);

    state = runOk(state, "git stash clear");
    assert.equal(state.stash.length, 0);
    assert.equal(run(state, "git stash pop").ok, false);
  });
});
