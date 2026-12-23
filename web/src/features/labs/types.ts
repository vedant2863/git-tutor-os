import type { GitRepoState } from "../../git-engine/types.ts";

export type LabDifficulty = "basic" | "intermediate" | "advanced";

export type RoadmapPhase = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type RoadmapStatus =
  | "covered"
  | "mostly_covered"
  | "in_progress"
  | "planned";

export interface LabHintLadder {
  readonly guidingQuestion: string;
  readonly conceptName: string;
  readonly workflowIdea: string;
  readonly singleCommand: string;
}

export interface LabCheckResult {
  readonly id: string;
  readonly label: string;
  readonly passed: boolean;
  readonly detail: string;
}

export interface LabCheckDefinition {
  readonly id: string;
  readonly label: string;
  readonly evaluate: (state: GitRepoState) => LabCheckResult;
}

export interface LabEvaluationSummary {
  readonly passed: number;
  readonly failed: number;
  readonly total: number;
  readonly allPassed: boolean;
  readonly results: readonly LabCheckResult[];
}

export interface GitLabDefinition {
  readonly id: string;
  readonly phase: RoadmapPhase;
  readonly roadmapStatus: RoadmapStatus;
  readonly title: string;
  readonly difficulty: LabDifficulty;
  readonly summary: string;
  readonly goal: string;
  readonly conceptNotes: string;
  readonly objectives: readonly string[];
  readonly commandFamilies: readonly string[];
  readonly hintLadder: LabHintLadder;
  readonly createInitialState: () => GitRepoState;
  readonly checks: readonly LabCheckDefinition[];
}
