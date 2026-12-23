import type { HintLevel } from "../../mentor/types.ts";
import type { LabProgressRecord, ProgressSnapshot } from "../types.ts";

export function createEmptyProgress(): ProgressSnapshot {
  return {
    labs: {},
    streak: {
      currentDays: 0,
      longestDays: 0,
      lastActiveDate: null,
    },
    version: 1,
  };
}

function dayDiff(fromDate: string, toDate: string): number {
  const from = Date.parse(`${fromDate}T00:00:00Z`);
  const to = Date.parse(`${toDate}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to)) return -1;
  return Math.round((to - from) / 86_400_000);
}

function advanceStreak(
  current: ProgressSnapshot["streak"],
  activeDate: string,
): ProgressSnapshot["streak"] {
  if (current.lastActiveDate === activeDate) {
    return current;
  }
  const diff = current.lastActiveDate
    ? dayDiff(current.lastActiveDate, activeDate)
    : -1;
  const nextCurrent = diff === 1 ? current.currentDays + 1 : 1;
  return {
    currentDays: nextCurrent,
    longestDays: Math.max(current.longestDays, nextCurrent),
    lastActiveDate: activeDate,
  };
}

function getOrCreateRecord(
  snapshot: ProgressSnapshot,
  labId: string,
): LabProgressRecord {
  return (
    snapshot.labs[labId] ?? {
      labId,
      completed: false,
      completedAt: null,
      attempts: 0,
      maxHintLevelUsed: 1 as HintLevel,
    }
  );
}

export function recordAttempt(
  snapshot: ProgressSnapshot,
  labId: string,
  hintLevelUsed: HintLevel = 1 as HintLevel,
): ProgressSnapshot {
  const existing = getOrCreateRecord(snapshot, labId);
  const nextHint = Math.max(existing.maxHintLevelUsed, hintLevelUsed) as HintLevel;
  return {
    ...snapshot,
    labs: {
      ...snapshot.labs,
      [labId]: {
        ...existing,
        attempts: existing.attempts + 1,
        maxHintLevelUsed: nextHint,
      },
    },
  };
}

export function recordLabCompletion(
  snapshot: ProgressSnapshot,
  labId: string,
  isoDate: string,
): ProgressSnapshot {
  const existing = getOrCreateRecord(snapshot, labId);
  return {
    ...snapshot,
    labs: {
      ...snapshot.labs,
      [labId]: {
        ...existing,
        completed: true,
        completedAt: existing.completedAt ?? isoDate,
        attempts: existing.attempts + 1,
      },
    },
    streak: advanceStreak(snapshot.streak, isoDate),
  };
}

export function serializeProgress(snapshot: ProgressSnapshot): string {
  return JSON.stringify(snapshot);
}

export function deserializeProgress(raw: string | null): ProgressSnapshot {
  if (!raw) return createEmptyProgress();
  try {
    const parsed = JSON.parse(raw) as Partial<ProgressSnapshot>;
    if (
      parsed &&
      parsed.version === 1 &&
      parsed.labs &&
      typeof parsed.labs === "object" &&
      parsed.streak &&
      typeof parsed.streak.currentDays === "number" &&
      typeof parsed.streak.longestDays === "number"
    ) {
      return {
        version: 1,
        labs: parsed.labs as Readonly<Record<string, LabProgressRecord>>,
        streak: {
          currentDays: parsed.streak.currentDays,
          longestDays: parsed.streak.longestDays,
          lastActiveDate: parsed.streak.lastActiveDate ?? null,
        },
      };
    }
    return createEmptyProgress();
  } catch {
    return createEmptyProgress();
  }
}

export function getCompletedLabIds(snapshot: ProgressSnapshot): readonly string[] {
  return Object.values(snapshot.labs)
    .filter((entry) => entry.completed)
    .map((entry) => entry.labId);
}
