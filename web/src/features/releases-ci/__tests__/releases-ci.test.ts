import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { executeCommand } from "../../git-engine/lib/execute.ts";
import { createInitializedRepo } from "../../git-engine/lib/state.ts";
import type { GitRepoState } from "../../git-engine/types.ts";
import {
  createInitialDeployState,
  deployToRender,
  rollbackRender,
  runCiPipeline,
} from "../lib/pipeline.ts";
import { createReleaseFromTag, generateChangelog } from "../lib/releases.ts";
import { bumpSemVer, formatSemVer, parseSemVer } from "../lib/semver.ts";

function run(state: GitRepoState, commands: readonly string[]): GitRepoState {
  let current = state;
  for (const cmd of commands) {
    const res = executeCommand(current, cmd);
    assert.equal(res.ok, true, res.stderr || res.stdout);
    current = res.nextState;
  }
  return current;
}

describe("releases-ci SemVer, releases, CI pipeline, and Render rollback", () => {
  it("parses, formats, and bumps SemVer cleanly across major/minor/patch", () => {
    assert.deepEqual(parseSemVer("v1.0.0"), { major: 1, minor: 0, patch: 0 });
    assert.equal(formatSemVer({ major: 1, minor: 2, patch: 3 }), "v1.2.3");
    assert.equal(parseSemVer("release-final"), null);

    assert.equal(bumpSemVer("v1.0.0", "minor"), "v1.1.0");
    assert.equal(bumpSemVer("v1.1.0", "patch"), "v1.1.1");
    assert.equal(bumpSemVer("v1.1.1", "major"), "v2.0.0");
  });

  it("creates GitHub Releases from tags with grouped changelog notes", () => {
    const state = run(createInitializedRepo(), [
      'echo "v1" > app.txt',
      "git add app.txt",
      'git commit -m "feat: initial release"',
      'git tag -a v1.0.0 -m "First stable release"',
      'echo "v1.1" > app.txt',
      "git add app.txt",
      'git commit -m "feat: add dark mode"',
      'echo "fix" > bug.txt',
      "git add bug.txt",
      'git commit -m "fix: resolve header spacing"',
      'git tag -a v1.1.0 -m "Dark mode & bugfix"',
    ]);

    const missing = createReleaseFromTag(state, "v9.9.9", []);
    assert.equal(missing.ok, false);

    const rel1 = createReleaseFromTag(state, "v1.0.0", [], undefined, 1000);
    assert.equal(rel1.ok, true);
    if (!rel1.ok) return;

    const rel2 = createReleaseFromTag(
      state,
      "v1.1.0",
      rel1.releases,
      undefined,
      2000,
    );
    assert.equal(rel2.ok, true);
    if (!rel2.ok) return;

    assert.equal(rel2.release.annotated, true);
    assert.match(rel2.release.notes, /### Features/);
    assert.match(rel2.release.notes, /add dark mode/);
    assert.match(rel2.release.notes, /### Bug Fixes/);
    assert.match(rel2.release.notes, /resolve header spacing/);
    assert.doesNotMatch(
      generateChangelog(state, "v1.1.0", state.refs.tags["v1.0.0"]),
      /initial release/,
    );
  });

  it("runs CI pipeline, blocks deploy on test failure, deploys, and rolls back Render", () => {
    let deployState = createInitialDeployState();

    const failedRun = runCiPipeline("v1.0.0", "production", { failTests: true });
    assert.equal(failedRun.status, "failed");
    assert.equal(failedRun.stages[1].status, "failed");
    assert.equal(failedRun.stages[3].status, "pending");

    const blocked = deployToRender(deployState, "production", "v0.9.0", {
      failTests: true,
      timestamp: 100,
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.nextState.production.activeVersion, null);

    const first = deployToRender(blocked.nextState, "production", "v1.0.0", {
      timestamp: 200,
    });
    assert.equal(first.ok, true);
    assert.equal(first.nextState.production.activeVersion, "v1.0.0");

    const second = deployToRender(first.nextState, "production", "v1.1.0", {
      timestamp: 300,
    });
    assert.equal(second.nextState.production.activeVersion, "v1.1.0");

    const invalidRollback = rollbackRender(second.nextState, "production", "v0.1.0");
    assert.equal(invalidRollback.ok, false);

    const rolled = rollbackRender(second.nextState, "production", "v1.0.0", 400);
    assert.equal(rolled.ok, true);
    assert.equal(rolled.nextState.production.activeVersion, "v1.0.0");
    assert.equal(rolled.nextState.production.history.length, 3);
    assert.equal(rolled.nextState.production.history[0].action, "rollback");
  });
});
