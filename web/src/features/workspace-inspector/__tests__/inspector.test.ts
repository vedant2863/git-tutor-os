import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { executeCommand } from "../../git-engine/lib/execute.ts";
import { createInitializedRepo } from "../../git-engine/lib/state.ts";
import {
  parseConflictBlocks,
  resolveAllConflicts,
  resolveConflictBlock,
} from "../lib/conflicts.ts";
import { classifyRepoZones } from "../lib/zones.ts";

describe("workspace-inspector conflicts & 3-zone classifier", () => {
  it("parses and resolves conflict blocks to current, incoming, or both", () => {
    const sample = [
      "header",
      "<<<<<<< HEAD",
      "line from main",
      "=======",
      "line from feat",
      ">>>>>>> feat",
      "footer",
    ].join("\n");

    const blocks = parseConflictBlocks("rebase-demo.txt", sample);
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0].oursLabel, "HEAD");
    assert.equal(blocks[0].theirsLabel, "feat");
    assert.equal(blocks[0].currentContent, "line from main");
    assert.equal(blocks[0].incomingContent, "line from feat");

    assert.equal(
      resolveConflictBlock(sample, blocks[0], "current"),
      "header\nline from main\nfooter",
    );
    assert.equal(
      resolveConflictBlock(sample, blocks[0], "incoming"),
      "header\nline from feat\nfooter",
    );
    assert.equal(
      resolveConflictBlock(sample, blocks[0], "both"),
      "header\nline from main\nline from feat\nfooter",
    );
  });

  it("resolves multiple conflict blocks in one file cleanly", () => {
    const multi = [
      "<<<<<<< HEAD",
      "a1",
      "=======",
      "a2",
      ">>>>>>> feat",
      "middle",
      "<<<<<<< HEAD",
      "b1",
      "=======",
      "b2",
      ">>>>>>> feat",
    ].join("\n");

    assert.equal(parseConflictBlocks("multi.txt", multi).length, 2);
    assert.equal(
      resolveAllConflicts("multi.txt", multi, "incoming"),
      "a2\nmiddle\nb2",
    );
  });

  it("classifies files across working-dir, staging, and head zones", () => {
    let state = createInitializedRepo();
    for (const cmd of [
      'echo "v1" > committed.txt',
      "git add committed.txt",
      'git commit -m "initial"',
      'echo "v2" > committed.txt',
      "git add committed.txt",
      'echo "v3" > committed.txt',
      'echo "new" > untracked.txt',
    ]) {
      const res = executeCommand(state, cmd);
      assert.equal(res.ok, true);
      state = res.nextState;
    }

    const zones = classifyRepoZones(state);
    assert.deepEqual(
      zones.head.map((f) => f.path),
      ["committed.txt"],
    );
    assert.deepEqual(
      zones.staging.map((f) => ({ path: f.path, status: f.status })),
      [{ path: "committed.txt", status: "staged" }],
    );
    assert.deepEqual(
      zones.workingDir.map((f) => ({ path: f.path, status: f.status })),
      [
        { path: "committed.txt", status: "modified" },
        { path: "untracked.txt", status: "untracked" },
      ],
    );
  });
});
