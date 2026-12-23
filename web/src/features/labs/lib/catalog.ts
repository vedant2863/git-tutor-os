import type { GitLabDefinition } from "../types.ts";
import { LABS_PHASES_1_3 } from "./phases/phase-1-3.ts";
import { LABS_PHASE_4 } from "./phases/phase-4.ts";
import { LABS_PHASES_5_8 } from "./phases/phase-5-8.ts";

export const ALL_LABS: readonly GitLabDefinition[] = [
  ...LABS_PHASES_1_3,
  ...LABS_PHASE_4,
  ...LABS_PHASES_5_8,
];

/** Default active lab resumes the learner's paused rebase conflict in rebase-demo.txt. */
export const DEFAULT_LAB_ID = "phase-4-rebase-demo";

export function getLabById(id: string): GitLabDefinition | undefined {
  return ALL_LABS.find((lab) => lab.id === id);
}

export function getDefaultLab(): GitLabDefinition {
  return getLabById(DEFAULT_LAB_ID) ?? ALL_LABS[0];
}
