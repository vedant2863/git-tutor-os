import type { GitRepoState, HookName } from "../types.ts";

export interface HookResult {
  readonly passed: boolean;
  readonly hook?: HookName;
  readonly message?: string;
}

/**
 * Declarative simulated hook runner (no eval or arbitrary code execution).
 */
export function runHook(
  state: GitRepoState,
  hook: HookName,
  commitMessage?: string,
): HookResult {
  const config = state.hooks?.[hook];
  if (!config || !config.enabled) {
    return { passed: true };
  }

  if (config.shouldFail) {
    return {
      passed: false,
      hook,
      message: config.message ?? `${hook} hook failed.`,
    };
  }

  if (hook === "commit-msg" && config.rejectPattern && commitMessage) {
    try {
      const regex = new RegExp(config.rejectPattern, "i");
      if (regex.test(commitMessage)) {
        return {
          passed: false,
          hook,
          message:
            config.message ??
            `commit-msg hook rejected message matching /${config.rejectPattern}/.`,
        };
      }
    } catch {
      // Ignore malformed declarative pattern safely
    }
  }

  return { passed: true };
}
