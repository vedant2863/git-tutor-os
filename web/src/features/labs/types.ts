import type { GitRepoState } from "@/features/git-engine";

export type LabDifficulty = "basic" | "intermediate" | "advanced";

export interface LabCheckResult {
  readonly id: string;
  readonly label: string;
  readonly passed: boolean;
  readonly detail?: string;
}

export interface LabCheckDefinition {
  readonly id: string;
  readonly label: string;
  readonly evaluate: (state: GitRepoState) => LabCheckResult;
}

export interface GitLabDefinition {
  readonly id: string;
  readonly title: string;
  readonly difficulty: LabDifficulty;
  readonly summary: string;
  readonly goal: string;
  readonly initialState: GitRepoState;
  readonly checks: readonly LabCheckDefinition[];
}
