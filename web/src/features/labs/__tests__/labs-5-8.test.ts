import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { executeCommand } from "../../git-engine/lib/execute.ts";
import type { GitRepoState } from "../../git-engine/types.ts";
import { ALL_LABS, getLabById } from "../lib/catalog.ts";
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

describe("labs catalog (Phases 5-8 & complete 8-phase coverage)", () => {
  it("covers all 8 roadmap phases with 12 total labs", () => {
    assert.equal(ALL_LABS.length, 12);
    const phases = new Set(ALL_LABS.map((lab) => lab.phase));
    for (let p = 1; p <= 8; p += 1) {
      assert.equal(phases.has(p as 1), true, `Missing phase ${p}`);
    }
  });

  it("solves Phase 5 tags/SemVer and Phase 6 Releases/Render labs", () => {
    const lab5 = getLabById("phase-5-tags-semver")!;
    assert.equal(evaluateLab(lab5, lab5.createInitialState()).allPassed, false);
    const solved5 = run(lab5.createInitialState(), [
      'git tag -a v1.1.0 -m "Add dashboard feature"',
      "git push origin --tags",
    ]);
    assert.equal(evaluateLab(lab5, solved5).allPassed, true);

    const lab6 = getLabById("phase-6-releases-render")!;
    assert.equal(evaluateLab(lab6, lab6.createInitialState()).allPassed, false);
    const solved6 = run(lab6.createInitialState(), [
      'git tag -a v1.2.0 -m "Release v1.2.0"',
      "git push origin --tags",
    ]);
    assert.equal(evaluateLab(lab6, solved6).allPassed, true);
  });

  it("solves Phase 7 revert/clean/.gitignore and bisect/submodule labs", () => {
    const lab7a = getLabById("phase-7-clean-stash-revert")!;
    assert.equal(evaluateLab(lab7a, lab7a.createInitialState()).allPassed, false);
    const solved7a = run(lab7a.createInitialState(), [
      "git revert HEAD",
      "git clean -fd",
    ]);
    assert.equal(evaluateLab(lab7a, solved7a).allPassed, true);

    const lab7b = getLabById("phase-7-bisect-submodule-fsck")!;
    assert.equal(evaluateLab(lab7b, lab7b.createInitialState()).allPassed, false);
    const solved7b = run(lab7b.createInitialState(), [
      "git bisect start",
      "git bisect bad",
      "git bisect good HEAD~1",
      "git bisect reset main",
      "git submodule add https://example.com/ui.git libs/ui",
    ]);
    assert.equal(evaluateLab(lab7b, solved7b).allPassed, true);
  });

  it("solves Phase 8 team PR/fork and release/hotfix labs", () => {
    const lab8a = getLabById("phase-8-team-pr-fork")!;
    assert.equal(evaluateLab(lab8a, lab8a.createInitialState()).allPassed, false);
    const solved8a = run(lab8a.createInitialState(), [
      "git fetch upstream",
      "git switch -c feature/profile",
      "git push -u origin feature/profile",
    ]);
    assert.equal(evaluateLab(lab8a, solved8a).allPassed, true);

    const lab8b = getLabById("phase-8-release-hotfix")!;
    assert.equal(evaluateLab(lab8b, lab8b.createInitialState()).allPassed, false);
    const solved8b = run(lab8b.createInitialState(), [
      "git cherry-pick hotfix/security",
      'git tag -a v1.0.1 -m "Security patch"',
    ]);
    assert.equal(evaluateLab(lab8b, solved8b).allPassed, true);
  });
});
