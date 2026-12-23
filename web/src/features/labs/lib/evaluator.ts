import type { GitRepoState } from "../../git-engine/types.ts";
import type { GitLabDefinition, LabEvaluationSummary } from "../types.ts";

/**
 * Pure lab check evaluator — executes all checks without mutating `state`.
 */
export function evaluateLab(
  lab: GitLabDefinition,
  state: GitRepoState,
): LabEvaluationSummary {
  const results = lab.checks.map((check) => check.evaluate(state));
  const passed = results.filter((r) => r.passed).length;
  const failed = results.length - passed;

  return {
    passed,
    failed,
    total: results.length,
    allPassed: results.length > 0 && failed === 0,
    results,
  };
}
