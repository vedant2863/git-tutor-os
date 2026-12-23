export type {
  GitLabDefinition,
  LabCheckDefinition,
  LabCheckResult,
  LabDifficulty,
  LabEvaluationSummary,
  LabHintLadder,
  RoadmapPhase,
  RoadmapStatus,
} from "./types.ts";

export {
  ALL_LABS,
  DEFAULT_LAB_ID,
  getDefaultLab,
  getLabById,
} from "./lib/catalog.ts";
export { evaluateLab } from "./lib/evaluator.ts";
export { LabSidebar, type LabSidebarProps } from "./components/LabSidebar.tsx";
