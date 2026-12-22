import type { HintLevel } from "@/features/mentor";

export interface LabProgressRecord {
  readonly labId: string;
  readonly completed: boolean;
  readonly completedAt: string | null;
  readonly attempts: number;
  readonly maxHintLevelUsed: HintLevel;
}

export interface StreakState {
  readonly currentDays: number;
  readonly longestDays: number;
  readonly lastActiveDate: string | null;
}

export interface ProgressSnapshot {
  readonly labs: Readonly<Record<string, LabProgressRecord>>;
  readonly streak: StreakState;
  readonly version: 1;
}
