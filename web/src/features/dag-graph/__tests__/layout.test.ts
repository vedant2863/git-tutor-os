import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { executeCommand } from "../../git-engine/lib/execute.ts";
import { createInitializedRepo } from "../../git-engine/lib/state.ts";
import type { GitRepoState } from "../../git-engine/types.ts";
import { getCommitChanges, layoutCommitGraph } from "../lib/layout.ts";

function run(state: GitRepoState, commands: readonly string[]): GitRepoState {
  let current = state;
  for (const command of commands) {
    const res = executeCommand(current, command);
    assert.equal(
      res.ok,
      true,
      `Expected '${command}' to pass, got stderr=${res.stderr} stdout=${res.stdout}`,
    );
    current = res.nextState;
  }
  return current;
}

describe("dag-graph pure layout engine", () => {
  it("handles empty repository cleanly", () => {
    const layout = layoutCommitGraph(createInitializedRepo());
    assert.equal(layout.nodes.length, 0);
    assert.equal(layout.edges.length, 0);
    assert.equal(layout.laneCount, 0);
    assert.equal(layout.orphanCount, 0);
  });

  it("pins main to lane 0, separates feature lane, and creates merge edge", () => {
    const state = run(createInitializedRepo(), [
      'echo "base" > app.txt',
      "git add app.txt",
      'git commit -m "base"',
      "git switch -c feat",
      'echo "feat" > feat.txt',
      "git add feat.txt",
      'git commit -m "feat commit"',
      "git switch main",
      'echo "main" > main.txt',
      "git add main.txt",
      'git commit -m "main commit"',
      'git merge feat -m "merge feat"',
    ]);

    const snapshot = structuredClone(state);
    const layout = layoutCommitGraph(state);
    assert.deepEqual(state, snapshot, "layoutCommitGraph must not mutate state");

    const mergeNode = layout.nodes.find((n) => n.message === "merge feat");
    const featNode = layout.nodes.find((n) => n.message === "feat commit");
    const mainNode = layout.nodes.find((n) => n.message === "main commit");
    const baseNode = layout.nodes.find((n) => n.message === "base");

    assert.ok(mergeNode && featNode && mainNode && baseNode);
    assert.equal(mergeNode.lane, 0);
    assert.equal(mainNode.lane, 0);
    assert.equal(baseNode.lane, 0);
    assert.equal(featNode.lane, 1);
    assert.ok(mergeNode.row < mainNode.row);
    assert.ok(mergeNode.row < featNode.row);
    assert.ok(mainNode.row < baseNode.row);
    assert.equal(layout.edges.filter((e) => e.isMerge).length, 1);
    assert.equal(mergeNode.isHead, true);
  });

  it("decorates annotated tags, lightweight tags, remotes, worktrees, and highlights", () => {
    const state = run(createInitializedRepo(), [
      "git remote add origin https://example.com/repo.git",
      'echo "v1" > version.txt',
      "git add version.txt",
      'git commit -m "release commit"',
      'git tag -a v1.0.0 -m "First stable release"',
      "git tag v1.0.0-light",
      "git push origin main",
      "git push origin --tags",
      "git worktree add -b hotfix /repo-hotfix",
    ]);

    const layout = layoutCommitGraph(state, { highlightedRef: "v1.0.0" });
    const node = layout.nodes[0];

    assert.deepEqual(node.branches, ["hotfix", "main"]);
    assert.deepEqual(node.remoteBranches, ["origin/main"]);
    assert.deepEqual(node.tags, [
      { name: "v1.0.0", annotated: true, message: "First stable release" },
      { name: "v1.0.0-light", annotated: false },
    ]);
    assert.deepEqual(node.worktrees, ["repo-hotfix"]);
    assert.equal(node.isHighlighted, true);
  });

  it("marks orphan commits after hard reset and toggles visibility with showOrphans", () => {
    const state = run(createInitializedRepo(), [
      'echo "a" > a.txt',
      "git add a.txt",
      'git commit -m "keep"',
      'echo "b" > b.txt',
      "git add b.txt",
      'git commit -m "dropped"',
      "git reset --hard HEAD~1",
    ]);

    const withOrphans = layoutCommitGraph(state, { showOrphans: true });
    assert.equal(withOrphans.orphanCount, 1);
    const orphan = withOrphans.nodes.find((n) => n.message === "dropped");
    assert.ok(orphan);
    assert.equal(orphan.isOrphan, true);
    assert.equal(
      withOrphans.edges.find((e) => e.from === orphan.hash)?.isDashed,
      true,
    );

    const hidden = layoutCommitGraph(state, { showOrphans: false });
    assert.equal(hidden.nodes.length, 1);
    assert.equal(hidden.orphanCount, 1);
  });

  it("marks detached HEAD, bisect markers, and computes commit file changes", () => {
    let state = run(createInitializedRepo(), [
      'echo "v1" > a.txt',
      "git add a.txt",
      'git commit -m "good base"',
      'echo "v2" > a.txt',
      'echo "new" > b.txt',
      "git add a.txt b.txt",
      'git commit -m "bad change"',
      "git switch --detach HEAD~1",
    ]);

    const detachedLayout = layoutCommitGraph(state);
    const headNode = detachedLayout.nodes.find((n) => n.isHead);
    assert.ok(headNode);
    assert.equal(headNode.isDetachedHead, true);

    const mainTip = state.refs.branches.main;
    const baseHash = state.refs.headCommit!;
    state = {
      ...state,
      bisect: {
        active: true,
        bad: mainTip,
        good: [baseHash],
        candidates: [mainTip],
        current: mainTip,
        steps: 1,
        culprit: null,
      },
    };
    const bisectLayout = layoutCommitGraph(state);
    const badNode = bisectLayout.nodes.find((n) => n.hash === mainTip);
    const goodNode = bisectLayout.nodes.find((n) => n.hash === baseHash);
    assert.equal(badNode?.isBisectBad, true);
    assert.equal(badNode?.isBisectCurrent, true);
    assert.equal(goodNode?.isBisectGood, true);

    const changes = getCommitChanges(state, mainTip);
    assert.deepEqual(changes, [
      { path: "a.txt", status: "modified" },
      { path: "b.txt", status: "added" },
    ]);
  });
});
