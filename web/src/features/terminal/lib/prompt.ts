import type { GitRepoState } from "../../git-engine/types.ts";

export interface PromptDescriptor {
  readonly refLabel: string;
  readonly modeLabel: string | null;
  readonly text: string;
}

/**
 * Derive the interactive terminal prompt purely from `GitRepoState`.
 */
export function formatPrompt(state: GitRepoState): PromptDescriptor {
  if (!state.initialized) {
    return {
      refLabel: "no-repo",
      modeLabel: null,
      text: "repo $",
    };
  }

  const refLabel = state.refs.detached
    ? state.refs.headCommit
      ? state.refs.headCommit.slice(0, 7)
      : "HEAD"
    : (state.refs.headBranch ?? state.config.defaultBranch);

  let modeLabel: string | null = null;
  if (state.conflict) {
    const modeMap: Readonly<Record<string, string>> = {
      merge: "MERGING",
      rebase: state.conflict.pausedForEdit ? "REBASING-EDIT" : "REBASING",
      "cherry-pick": "CHERRY-PICKING",
      revert: "REVERTING",
      "stash-apply": "STASH-CONFLICT",
    };
    modeLabel = modeMap[state.conflict.operation] ?? "CONFLICT";
  } else if (state.bisect?.active) {
    modeLabel = "BISECTING";
  }

  const modeSuffix = modeLabel ? ` (${modeLabel})` : "";
  return {
    refLabel,
    modeLabel,
    text: `(${refLabel}${modeSuffix}) $`,
  };
}

/**
 * Return the remaining ghost-text suffix when `suggestion` extends `input`.
 * Returns `""` if input does not match the suggestion prefix or already equals it.
 */
export function getGhostSuffix(input: string, suggestion: string | null): string {
  if (!suggestion) return "";
  if (input.length === 0) return suggestion;
  if (suggestion === input) return "";
  if (suggestion.startsWith(input)) {
    return suggestion.slice(input.length);
  }
  return "";
}
