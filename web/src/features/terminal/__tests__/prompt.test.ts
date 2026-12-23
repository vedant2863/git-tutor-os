import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { executeCommand } from "../../git-engine/lib/execute.ts";
import { createEmptyRepo, createInitializedRepo } from "../../git-engine/lib/state.ts";
import { formatPrompt, getGhostSuffix } from "../lib/prompt.ts";

describe("terminal prompt & ghost-text helpers", () => {
  it("formats uninitialized and standard branch prompts", () => {
    const empty = formatPrompt(createEmptyRepo());
    assert.equal(empty.refLabel, "no-repo");
    assert.equal(empty.modeLabel, null);

    const init = formatPrompt(createInitializedRepo());
    assert.equal(init.refLabel, "main");
    assert.equal(init.modeLabel, null);
    assert.equal(init.text, "(main) $");
  });

  it("shows detached HEAD short hash and conflict/bisect mode labels", () => {
    let state = createInitializedRepo();
    for (const cmd of [
      'echo "base" > rebase-demo.txt',
      "git add rebase-demo.txt",
      'git commit -m "base"',
      "git switch -c feat",
      'echo "feat" > rebase-demo.txt',
      "git add rebase-demo.txt",
      'git commit -m "feat"',
      "git switch main",
      'echo "main" > rebase-demo.txt',
      "git add rebase-demo.txt",
      'git commit -m "main"',
      "git switch feat",
    ]) {
      const res = executeCommand(state, cmd);
      assert.equal(res.ok, true);
      state = res.nextState;
    }

    const paused = executeCommand(state, "git rebase main");
    const rebasePrompt = formatPrompt(paused.nextState);
    assert.equal(rebasePrompt.modeLabel, "REBASING");
    assert.match(rebasePrompt.text, /\(REBASING\)/);

    const bisecting = {
      ...state,
      bisect: {
        active: true,
        bad: state.refs.headCommit,
        good: [],
        candidates: [],
        current: state.refs.headCommit,
        steps: 0,
        culprit: null,
      },
    };
    assert.equal(formatPrompt(bisecting).modeLabel, "BISECTING");

    const detached = executeCommand(state, "git switch --detach HEAD~1");
    assert.match(formatPrompt(detached.nextState).refLabel, /^[0-9a-f]{7}$/);
  });

  it("computes ghost-text suffixes cleanly for Tab acceptance", () => {
    assert.equal(getGhostSuffix("", "git status"), "git status");
    assert.equal(
      getGhostSuffix("git reb", "git rebase --continue"),
      "ase --continue",
    );
    assert.equal(getGhostSuffix("git status", "git status"), "");
    assert.equal(getGhostSuffix("git log", "git rebase --continue"), "");
    assert.equal(getGhostSuffix("git", null), "");
  });
});
