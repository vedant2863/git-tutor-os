import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { executeCommand } from "../lib/execute.ts";
import { createEmptyRepo, createInitializedRepo } from "../lib/state.ts";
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

describe("git-engine basic commands & shell helpers", () => {
  it("rejects git commands before init and initializes cleanly", () => {
    const empty = createEmptyRepo();
    const uninit = run(empty, "git status");
    assert.equal(uninit.ok, false);
    assert.match(uninit.stderr, /not a git repository/);

    const init = run(empty, "git init");
    assert.equal(init.ok, true);
    assert.equal(init.nextState.initialized, true);
    assert.equal(init.nextState.refs.headBranch, "main");
    assert.match(init.stdout, /Initialized empty Git repository/);

    const reinit = run(init.nextState, "git init");
    assert.equal(reinit.ok, true);
    assert.match(reinit.stdout, /Reinitialized existing Git repository/);

    const custom = run(createEmptyRepo(), "git init -b trunk");
    assert.equal(custom.ok, true);
    assert.equal(custom.nextState.refs.headBranch, "trunk");
  });

  it("supports git config get, set, --global, and --list", () => {
    let state = createEmptyRepo();
    state = runOk(state, 'git config --global user.name "Ada Lovelace"');
    assert.equal(run(state, "git config --global user.name").stdout, "Ada Lovelace");

    state = runOk(state, "git init");
    state = runOk(state, 'git config user.email "ada@example.org"');
    assert.equal(run(state, "git config user.email").stdout, "ada@example.org");

    const list = run(state, "git config --list");
    assert.equal(list.ok, true);
    assert.match(list.stdout, /user\.name=Ada Lovelace/);
    assert.match(list.stdout, /user\.email=ada@example\.org/);
    assert.match(list.stdout, /init\.defaultbranch=main/);

    const bad = run(state, "git config unknown.key");
    assert.equal(bad.ok, false);
  });

  it("supports shell helpers echo >, echo >>, echo -n, cat, ls, touch, rm, help", () => {
    let state = createInitializedRepo();
    state = runOk(state, 'echo "hello world" > notes.txt');
    state = runOk(state, 'echo "line two" >> notes.txt');
    state = runOk(state, "echo -n raw > raw.txt");
    state = runOk(state, "touch empty.txt");

    const cat = run(state, "cat notes.txt");
    assert.equal(cat.ok, true);
    assert.equal(cat.stdout, "hello world\nline two\n");
    assert.equal(run(state, "cat raw.txt").stdout, "raw");
    assert.equal(run(state, "ls").stdout, "empty.txt\nnotes.txt\nraw.txt");

    state = runOk(state, "rm empty.txt");
    assert.equal(run(state, "cat empty.txt").ok, false);
    assert.match(run(state, "help").stdout, /git init/);

    const unknown = run(state, "notarealcmd");
    assert.equal(unknown.ok, false);
    assert.match(unknown.stderr, /command not found/);
  });

  it("handles status, add, commit, restore, and rm lifecycle", () => {
    let state = createInitializedRepo();
    assert.match(run(state, "git status").stdout, /No commits yet/);

    state = runOk(state, 'echo "v1" > app.js');
    assert.match(run(state, "git status -s").stdout, /\?\? app\.js/);
    assert.equal(run(state, 'git commit -m "empty"').ok, false);

    state = runOk(state, "git add app.js");
    assert.match(run(state, "git status -s").stdout, /A  app\.js/);

    state = runOk(state, 'git commit -m "feat: initial app"');
    assert.match(run(state, "git status").stdout, /working tree clean/);
    const firstHash = state.refs.headCommit;
    assert.ok(firstHash);

    // Modify, verify unstaged restore, then stage and unstage with restore --staged
    state = runOk(state, 'echo "v2" > app.js');
    assert.match(run(state, "git status -s").stdout, / M app\.js/);
    state = runOk(state, "git restore app.js");
    assert.equal(run(state, "cat app.js").stdout, "v1\n");

    state = runOk(state, 'echo "v2" > app.js');
    state = runOk(state, "git add app.js");
    assert.match(run(state, "git status -s").stdout, /M  app\.js/);
    state = runOk(state, "git restore --staged app.js");
    assert.match(run(state, "git status -s").stdout, / M app\.js/);

    // Combined -am flag and --amend
    state = runOk(state, 'git commit -am "feat: v2"');
    assert.equal(run(state, "cat app.js").stdout, "v2\n");
    state = runOk(state, 'git commit --amend -m "feat: v2 amended"');
    assert.equal(state.commits[state.refs.headCommit!].message, "feat: v2 amended");
    assert.deepEqual(state.commits[state.refs.headCommit!].parents, [firstHash]);

    // restore --source pulls historical file content
    state = runOk(state, `git restore --source ${firstHash} app.js`);
    assert.equal(run(state, "cat app.js").stdout, "v1\n");
    state = runOk(state, "git add app.js");
    state = runOk(state, 'git commit -m "restore v1"');

    // git rm --cached keeps working copy; git rm deletes both
    state = runOk(state, 'echo "temp" > temp.txt');
    state = runOk(state, "git add temp.txt");
    state = runOk(state, 'git commit -m "add temp"');
    state = runOk(state, "git rm --cached temp.txt");
    assert.equal(Object.hasOwn(state.stagingIndex, "temp.txt"), false);
    assert.equal(Object.hasOwn(state.workingDir, "temp.txt"), true);

    state = runOk(state, "git add temp.txt");
    state = runOk(state, "git rm temp.txt");
    assert.equal(Object.hasOwn(state.stagingIndex, "temp.txt"), false);
    assert.equal(Object.hasOwn(state.workingDir, "temp.txt"), false);
  });

  it("supports diff, log, and show variations", () => {
    let state = createInitializedRepo();
    state = runOk(state, 'echo "alpha" > a.txt');
    state = runOk(state, "git add .");
    state = runOk(state, 'git commit -m "first"');
    const c1 = state.refs.headCommit!;

    state = runOk(state, 'echo "beta" >> a.txt');
    const unstagedDiff = run(state, "git diff");
    assert.equal(unstagedDiff.ok, true);
    assert.match(unstagedDiff.stdout, /\+beta/);

    state = runOk(state, "git add a.txt");
    assert.equal(run(state, "git diff").stdout, "");
    const stagedDiff = run(state, "git diff --staged");
    assert.match(stagedDiff.stdout, /\+beta/);

    state = runOk(state, 'git commit -m "second"');
    const c2 = state.refs.headCommit!;

    const rangeDiff = run(state, `git diff ${c1} ${c2}`);
    assert.equal(rangeDiff.ok, true);
    assert.match(rangeDiff.stdout, /\+beta/);

    const statDiff = run(state, `git diff --stat ${c1} ${c2}`);
    assert.match(statDiff.stdout, /a\.txt \| modified/);

    const logOne = run(state, "git log --oneline -n 1");
    assert.equal(logOne.ok, true);
    assert.equal(logOne.stdout.split("\n").length, 1);
    assert.match(logOne.stdout, /second/);

    const logFull = run(state, "git log --graph --all");
    assert.match(logFull.stdout, /\* commit /);
    assert.match(logFull.stdout, /first/);
    assert.match(logFull.stdout, /second/);

    const showCommit = run(state, "git show HEAD");
    assert.equal(showCommit.ok, true);
    assert.match(showCommit.stdout, /second/);
    assert.match(showCommit.stdout, /\+beta/);

    const showBlob = run(state, `git show ${c1}:a.txt`);
    assert.equal(showBlob.ok, true);
    assert.equal(showBlob.stdout, "alpha\n");
  });

  it("supports branch, switch, checkout, and tag workflows", () => {
    let state = createInitializedRepo();
    state = runOk(state, 'echo "base" > base.txt');
    state = runOk(state, "git add .");
    state = runOk(state, 'git commit -m "base"');
    const baseHash = state.refs.headCommit!;

    // Create and list branches
    state = runOk(state, "git branch feature");
    assert.match(run(state, "git branch").stdout, /\* main/);
    assert.match(run(state, "git branch").stdout, /  feature/);

    // Rename branch
    state = runOk(state, "git branch -m feature feat/login");
    assert.ok(Object.hasOwn(state.refs.branches, "feat/login"));
    assert.equal(Object.hasOwn(state.refs.branches, "feature"), false);

    // switch -c and checkout -b
    state = runOk(state, "git switch feat/login");
    assert.equal(state.refs.headBranch, "feat/login");
    state = runOk(state, 'echo "login" > login.txt');
    state = runOk(state, "git add login.txt");
    state = runOk(state, 'git commit -m "add login"');

    // Cannot safe-delete unmerged branch from main, -D forces
    state = runOk(state, "git switch main");
    assert.equal(run(state, "git branch -d feat/login").ok, false);
    state = runOk(state, "git branch -D feat/login");
    assert.equal(Object.hasOwn(state.refs.branches, "feat/login"), false);

    // checkout -b and detached HEAD via checkout / switch --detach
    state = runOk(state, "git checkout -b hotfix");
    assert.equal(state.refs.headBranch, "hotfix");
    assert.equal(run(state, `git switch ${baseHash}`).ok, false);
    state = runOk(state, `git switch --detach ${baseHash}`);
    assert.equal(state.refs.detached, true);
    state = runOk(state, "git checkout main");
    assert.equal(state.refs.detached, false);
    assert.equal(state.refs.headBranch, "main");

    // Tags: lightweight, annotated, list, delete
    state = runOk(state, "git tag v1.0.0");
    state = runOk(state, 'git tag -a v1.1.0 -m "release 1.1"');
    assert.equal(run(state, "git tag -l").stdout, "v1.0.0\nv1.1.0");
    state = runOk(state, "git tag -d v1.1.0");
    assert.equal(run(state, "git tag").stdout, "v1.0.0");
  });

  it("never mutates input state even when a command fails", () => {
    const state = createInitializedRepo({ workingDir: { "a.txt": "hello\n" } });
    const badCommands = [
      "git add missing.txt",
      'git commit -m "fail"',
      "git switch nonexistent",
      "git merge missing",
      "git reset --soft --hard HEAD",
      "git stash pop",
      "git worktree remove /repo",
      "git push origin main",
    ];
    for (const cmd of badCommands) {
      const res = run(state, cmd);
      assert.equal(res.ok, false, `expected failure for ${cmd}`);
      assert.equal(res.nextState.commandLog.length, 1);
    }
  });
});
