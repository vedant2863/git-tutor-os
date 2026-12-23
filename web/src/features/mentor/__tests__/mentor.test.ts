import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getDefaultLab } from "../../labs/lib/catalog.ts";
import {
  explainRepoState,
  getNextHint,
  respondOffline,
} from "../lib/offline-mentor.ts";
import { dispatchMentorRpc } from "../lib/rpc-contracts.ts";

describe("mentor offline 4-step hint ladder & RPC dispatcher", () => {
  it("climbs hint ladder one step at a time and suggests a command only at level 4", () => {
    const lab = getDefaultLab();
    const state = lab.createInitialState();

    const step1 = getNextHint(lab, 1, state);
    assert.equal(step1.hintKind, "guiding_question");
    assert.equal(step1.suggestedCommand, undefined);
    assert.equal(step1.nextLevel, 2);

    const step2 = getNextHint(lab, step1.nextLevel, state);
    assert.equal(step2.hintKind, "concept_name");
    assert.equal(step2.suggestedCommand, undefined);
    assert.equal(step2.nextLevel, 3);

    const step3 = getNextHint(lab, step2.nextLevel, state);
    assert.equal(step3.hintKind, "workflow_idea");
    assert.equal(step3.suggestedCommand, undefined);
    assert.equal(step3.nextLevel, 4);

    const step4 = getNextHint(lab, step3.nextLevel, state);
    assert.equal(step4.hintKind, "single_command");
    assert.equal(step4.suggestedCommand, lab.hintLadder.singleCommand);
    assert.equal(step4.nextLevel, 4);
  });

  it("refuses begging for the full solution and still nudges one step", () => {
    const lab = getDefaultLab();
    const state = lab.createInitialState();

    const reply = respondOffline(
      lab,
      1,
      state,
      "Please just give me the full solution!",
    );
    assert.equal(reply.refusedSpoiler, true);
    assert.equal(reply.suggestedCommand, undefined);
    assert.equal(reply.nextLevel, 2);
    assert.match(reply.text, /won't dump the full solution/i);
  });

  it("explains paused rebase-demo.txt conflict state clearly", () => {
    const lab = getDefaultLab();
    const state = lab.createInitialState();
    const explanation = explainRepoState(state);
    assert.match(explanation, /detached/i);
    assert.match(explanation, /rebase-demo\.txt/);
  });

  it("dispatches typed RPC tools and rejects unknown tools safely", () => {
    const called: string[] = [];
    const handlers = {
      onHighlightCommit: (ref: string) => called.push(`highlight:${ref}`),
      onSuggestCommand: (cmd: string) => called.push(`suggest:${cmd}`),
      onRunChecks: () => called.push("checks"),
      onOpenLab: (id: string) => called.push(`lab:${id}`),
    };

    assert.equal(
      dispatchMentorRpc("highlight_commit", { ref: "HEAD" }, handlers).ok,
      true,
    );
    assert.equal(
      dispatchMentorRpc("suggest_command", { command: "git status" }, handlers).ok,
      true,
    );
    assert.equal(dispatchMentorRpc("run_checks", {}, handlers).ok, true);
    assert.equal(
      dispatchMentorRpc("open_lab", { labId: "phase-4-rebase-demo" }, handlers).ok,
      true,
    );
    assert.equal(dispatchMentorRpc("bogus_tool", {}, handlers).ok, false);
    assert.equal(
      dispatchMentorRpc("highlight_commit", { ref: "" }, handlers).ok,
      false,
    );
    assert.deepEqual(called, [
      "highlight:HEAD",
      "suggest:git status",
      "checks",
      "lab:phase-4-rebase-demo",
    ]);
  });
});
