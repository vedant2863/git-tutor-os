import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createEmptyProgress,
  deserializeProgress,
  getCompletedLabIds,
  recordAttempt,
  recordLabCompletion,
  serializeProgress,
} from "../lib/store.ts";

describe("progress pure state reducers and streak tracker", () => {
  it("records attempts, max hint level, completion, and consecutive daily streaks", () => {
    let snap = createEmptyProgress();
    snap = recordAttempt(snap, "phase-4-rebase-demo", 2);
    snap = recordAttempt(snap, "phase-4-rebase-demo", 1);
    assert.equal(snap.labs["phase-4-rebase-demo"].attempts, 2);
    assert.equal(snap.labs["phase-4-rebase-demo"].maxHintLevelUsed, 2);

    snap = recordLabCompletion(snap, "phase-4-rebase-demo", "2026-12-22");
    assert.equal(snap.streak.currentDays, 1);
    assert.equal(snap.streak.longestDays, 1);

    // Same day keeps streak at 1
    snap = recordLabCompletion(snap, "phase-1-fundamentals", "2026-12-22");
    assert.equal(snap.streak.currentDays, 1);

    // Next day increments streak to 2
    snap = recordLabCompletion(snap, "phase-5-tags-semver", "2026-12-23");
    assert.equal(snap.streak.currentDays, 2);
    assert.equal(snap.streak.longestDays, 2);

    // Gap resets current streak to 1 while preserving longest
    snap = recordLabCompletion(snap, "phase-6-releases-render", "2026-12-28");
    assert.equal(snap.streak.currentDays, 1);
    assert.equal(snap.streak.longestDays, 2);

    assert.equal(getCompletedLabIds(snap).length, 4);
  });

  it("serializes cleanly and falls back safely on corrupted JSON", () => {
    const snap = recordLabCompletion(
      createEmptyProgress(),
      "phase-4-rebase-demo",
      "2026-12-23",
    );
    const roundtrip = deserializeProgress(serializeProgress(snap));
    assert.deepEqual(roundtrip, snap);

    const invalid = deserializeProgress("{not valid json");
    assert.deepEqual(invalid, createEmptyProgress());
    assert.deepEqual(deserializeProgress(null), createEmptyProgress());
  });
});
