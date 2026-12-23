import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyRebaseTodo } from "../lib/commands/history/index.ts";
import { executeCommand } from "../lib/execute.ts";
import { createInitializedRepo } from "../lib/state.ts";
import type { GitRepoState } from "../types.ts";

function run(state: GitRepoState, commands: readonly string[]): GitRepoState {
  let current = state;
  for (const command of commands) {
    const res = executeCommand(current, command);
    assert.equal(
      res.ok,
      true,
      `Expected '${command}' to succeed, got stderr=${res.stderr} stdout=${res.stdout}`,
    );
    current = res.nextState;
  }
  return current;
}

describe("git-engine roadmap gaps (Phases 3, 4, 5, 7, 8)", () => {
  it("detects CONFLICT (add/add) when both branches create the same file differently", () => {
    let state = run(createInitializedRepo(), [
      'echo "base" > readme.txt',
      "git add readme.txt",
      'git commit -m "initial"',
      "git switch -c topic",
      'echo "from topic" > shared.txt',
      "git add shared.txt",
      'git commit -m "add shared on topic"',
      "git switch main",
      'echo "from main" > shared.txt',
      "git add shared.txt",
      'git commit -m "add shared on main"',
    ]);

    const res = executeCommand(state, "git merge topic");
    assert.equal(res.ok, false);
    assert.match(res.stdout, /CONFLICT \(add\/add\): Merge conflict in shared\.txt/);
    assert.equal(res.nextState.conflict?.conflictKinds?.["shared.txt"], "add/add");
    assert.match(res.nextState.workingDir["shared.txt"], /<<<<<<< HEAD/);
  });

  it("supports git rebase --skip to drop a conflicting commit and finish cleanly", () => {
    let state = run(createInitializedRepo(), [
      'echo "line 1" > rebase-demo.txt',
      "git add rebase-demo.txt",
      'git commit -m "base"',
      "git switch -c feat",
      'echo "feat conflict" > rebase-demo.txt',
      "git add rebase-demo.txt",
      'git commit -m "feat edit rebase-demo"',
      'echo "extra" > keep.txt',
      "git add keep.txt",
      'git commit -m "feat add keep"',
      "git switch main",
      'echo "main conflict" > rebase-demo.txt',
      "git add rebase-demo.txt",
      'git commit -m "main edit rebase-demo"',
      "git switch feat",
    ]);

    const paused = executeCommand(state, "git rebase main");
    assert.equal(paused.ok, false);
    assert.match(paused.stdout, /CONFLICT \(content\): Merge conflict in rebase-demo\.txt/);
    assert.match(paused.stdout, /git rebase --skip/);

    const skipped = executeCommand(paused.nextState, "git rebase --skip");
    assert.equal(skipped.ok, true, skipped.stderr || skipped.stdout);
    assert.equal(skipped.nextState.conflict, null);
    assert.equal(skipped.nextState.refs.headBranch, "feat");
    assert.equal(skipped.nextState.workingDir["rebase-demo.txt"], "main conflict\n");
    assert.equal(skipped.nextState.workingDir["keep.txt"], "extra\n");
  });

  it("supports interactive rebase todo reorder, reword, edit, fixup, and drop", () => {
    let state = run(createInitializedRepo(), [
      'echo "base" > base.txt',
      "git add base.txt",
      'git commit -m "base"',
      "git switch -c topic",
      'echo "a" > a.txt',
      "git add a.txt",
      'git commit -m "commit A"',
      'echo "b" > b.txt',
      "git add b.txt",
      'git commit -m "commit B"',
      'echo "c" > c.txt',
      "git add c.txt",
      'git commit -m "commit C"',
    ]);

    const hC = state.refs.headCommit!;
    const hB = state.commits[hC].parents[0];
    const hA = state.commits[hB].parents[0];

    // Reorder C before A (reword), fixup A into C, drop B
    const todoRes = applyRebaseTodo(state, "main", [
      { action: "reword", commitHash: hC, message: "feat: C reworded" },
      { action: "fixup", commitHash: hA },
      { action: "drop", commitHash: hB },
    ]);
    assert.equal(todoRes.ok, true, todoRes.stderr || todoRes.stdout);
    const tip = todoRes.nextState.commits[todoRes.nextState.refs.headCommit!];
    assert.equal(tip.message, "feat: C reworded");
    assert.equal(tip.tree["a.txt"], "a\n");
    assert.equal(tip.tree["c.txt"], "c\n");
    assert.equal(Object.hasOwn(tip.tree, "b.txt"), false);

    // Also test `edit` pause + amend + `--continue`
    const editRes = applyRebaseTodo(state, "main", [
      { action: "edit", commitHash: hA },
      { action: "pick", commitHash: hB },
    ]);
    assert.equal(editRes.ok, true);
    assert.equal(editRes.nextState.conflict?.pausedForEdit, true);
    const amended = executeCommand(
      editRes.nextState,
      'git commit --amend -m "commit A amended"',
    );
    assert.equal(amended.ok, true);
    const resumed = executeCommand(amended.nextState, "git rebase --continue");
    assert.equal(resumed.ok, true, resumed.stderr || resumed.stdout);
    assert.equal(resumed.nextState.conflict, null);
    assert.equal(resumed.nextState.refs.headBranch, "topic");
    const log = executeCommand(resumed.nextState, "git log --oneline");
    assert.match(log.stdout, /commit A amended/);
    assert.match(log.stdout, /commit B/);
  });

  it("prunes stale prunable worktrees while keeping active worktrees intact", () => {
    let state = run(createInitializedRepo(), [
      'echo "hello" > app.txt',
      "git add app.txt",
      'git commit -m "initial"',
      "git worktree add -b hotfix /repo-hotfix",
      "git worktree add -b stale /repo-stale",
    ]);

    state = {
      ...state,
      worktrees: state.worktrees.map((wt) =>
        wt.path === "/repo-stale" ? { ...wt, prunable: true } : wt,
      ),
    };

    const pruned = executeCommand(state, "git worktree prune");
    assert.equal(pruned.ok, true);
    assert.match(pruned.stdout, /Removing worktrees\/repo-stale/);
    assert.equal(
      pruned.nextState.worktrees.some((wt) => wt.path === "/repo-stale"),
      false,
    );
    assert.equal(
      pruned.nextState.worktrees.some((wt) => wt.path === "/repo-hotfix"),
      true,
    );
  });

  it("tracks annotated vs lightweight tags and syncs/deletes remote tags", () => {
    let state = run(createInitializedRepo(), [
      "git remote add origin https://example.com/git-tutor-os.git",
      'echo "v1" > version.txt',
      "git add version.txt",
      'git commit -m "first stable"',
      'git tag -a v1.0.0 -m "First stable release"',
      "git tag v1.0.0-light",
    ]);

    assert.equal(state.refs.tagObjects?.["v1.0.0"]?.annotated, true);
    assert.equal(state.refs.tagObjects?.["v1.0.0-light"]?.annotated, false);

    const listNotes = executeCommand(state, "git tag -n");
    assert.match(listNotes.stdout, /v1\.0\.0\s+First stable release/);

    const showTag = executeCommand(state, "git show v1.0.0");
    assert.match(showTag.stdout, /tag v1\.0\.0/);
    assert.match(showTag.stdout, /Tagger:/);
    assert.match(showTag.stdout, /First stable release/);

    state = run(state, ["git push origin --tags"]);
    assert.ok(state.remotes.origin.tags?.["v1.0.0"]);
    assert.ok(state.remotes.origin.tags?.["v1.0.0-light"]);

    state = run(state, ["git push origin --delete v1.0.0-light"]);
    assert.equal(Object.hasOwn(state.remotes.origin.tags ?? {}, "v1.0.0-light"), false);

    // Delete local v1.0.0 and re-fetch with --tags
    state = run(state, ["git tag -d v1.0.0", "git fetch origin --tags"]);
    assert.ok(state.refs.tags["v1.0.0"]);
  });

  it("evaluates .gitignore rules with check-ignore and cleans untracked files safely", () => {
    const state = run(createInitializedRepo(), [
      'echo "init" > app.ts',
      'echo "*.log" > .gitignore',
      'echo "!important.log" >> .gitignore',
      'echo "dist/" >> .gitignore',
      "git add app.ts .gitignore",
      'git commit -m "add app and gitignore"',
      'echo "noise" > debug.log',
      'echo "keep" > important.log',
      'echo "bundle" > dist/out.js',
      'echo "scratch" > temp.txt',
      'echo "nested" > tmp/file.txt',
    ]);

    const ignoredDebug = executeCommand(state, "git check-ignore -v debug.log");
    assert.equal(ignoredDebug.ok, true);
    assert.match(ignoredDebug.stdout, /\.gitignore:1:\*\.log\tdebug\.log/);

    const negatedImportant = executeCommand(state, "git check-ignore important.log");
    assert.equal(negatedImportant.ok, false);

    const dryRun = executeCommand(state, "git clean -n");
    assert.match(dryRun.stdout, /Would remove important\.log/);
    assert.match(dryRun.stdout, /Would remove temp\.txt/);
    assert.doesNotMatch(dryRun.stdout, /debug\.log/);
    assert.equal(Object.hasOwn(dryRun.nextState.workingDir, "temp.txt"), true);

    const cleaned = executeCommand(state, "git clean -fd");
    assert.equal(cleaned.ok, true);
    assert.equal(Object.hasOwn(cleaned.nextState.workingDir, "temp.txt"), false);
    assert.equal(Object.hasOwn(cleaned.nextState.workingDir, "tmp/file.txt"), false);
    assert.equal(Object.hasOwn(cleaned.nextState.workingDir, "debug.log"), true);

    const cleanedIgnored = executeCommand(cleaned.nextState, "git clean -fdx");
    assert.equal(Object.hasOwn(cleanedIgnored.nextState.workingDir, "debug.log"), false);
    assert.equal(Object.hasOwn(cleanedIgnored.nextState.workingDir, "dist/out.js"), false);
  });

  it("runs declarative hooks, manages submodules, and reports dangling commits via fsck/gc", () => {
    let state = run(createInitializedRepo(), [
      'echo "a" > file.txt',
      "git add file.txt",
      'git commit -m "first"',
    ]);

    // Configure failing pre-commit hook
    state = {
      ...state,
      hooks: {
        "pre-commit": { enabled: true, shouldFail: true, message: "lint failed" },
        "commit-msg": { enabled: true, rejectPattern: "^wip$", message: "use descriptive message" },
      },
    };
    state = run(state, ['echo "b" > file.txt', "git add file.txt"]);

    const blocked = executeCommand(state, 'git commit -m "second"');
    assert.equal(blocked.ok, false);
    assert.match(blocked.stderr, /lint failed/);

    // Pass pre-commit, fail commit-msg
    state = {
      ...state,
      hooks: {
        ...state.hooks,
        "pre-commit": { enabled: false },
      },
    };
    const badMsg = executeCommand(state, 'git commit -m "wip"');
    assert.equal(badMsg.ok, false);
    assert.match(badMsg.stderr, /use descriptive message/);

    // Good commit succeeds
    state = run(state, [
      'git commit -m "feat: update file"',
      "git submodule add https://example.com/lib.git libs/core",
    ]);
    const subStatus = executeCommand(state, "git submodule status");
    assert.match(subStatus.stdout, /libs\/core/);
    assert.match(state.workingDir[".gitmodules"], /\[submodule "libs\/core"\]/);

    // Hard reset leaves a dangling commit reported by fsck & gc
    const orphanHash = state.refs.headCommit!;
    state = run(state, ["git reset --hard HEAD~1"]);
    const fsck = executeCommand(state, "git fsck");
    assert.match(fsck.stdout, new RegExp(`dangling commit ${orphanHash}`));
    const gc = executeCommand(state, "git gc");
    assert.match(gc.stdout, /1 unreachable commit kept in reflog window/);
  });

  it("blocks direct pushes to protected branches and guides learners to PRs", () => {
    const state = run(
      createInitializedRepo({
        remotes: {
          origin: {
            name: "origin",
            url: "https://example.com/team/repo.git",
            branches: {},
            protectedBranches: ["main"],
          },
        },
      }),
      ['echo "v1" > app.txt', "git add app.txt", 'git commit -m "initial"'],
    );

    const blocked = executeCommand(state, "git push origin main");
    assert.equal(blocked.ok, false);
    assert.match(blocked.stderr, /Protected branch update failed/);
    assert.match(blocked.stderr, /Pull Request/i);

    const featPush = executeCommand(
      run(state, ["git switch -c feat/login"]),
      "git push -u origin feat/login",
    );
    assert.equal(featPush.ok, true);
  });
});
