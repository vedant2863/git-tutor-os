import type { GitRepoState, RepoSnapshot } from "../types.ts";
import { getCurrentBranchLabel } from "./refs.ts";
import { computeFileStatus } from "./state.ts";

export interface RepoSnapshotMeta {
  readonly labId?: string;
  readonly labTitle?: string;
  readonly maxRecentCommands?: number;
}

const DEFAULT_LAB_ID = "sandbox";
const DEFAULT_LAB_TITLE = "Git Sandbox";
const DEFAULT_MAX_RECENT_COMMANDS = 10;

/**
 * Convert an in-browser GitRepoState into the exact snake_case RepoSnapshot
 * contract expected by agent/src/ducky_agent/domain/models.py.
 */
export function toRepoSnapshot(
  state: GitRepoState,
  meta: RepoSnapshotMeta = {},
): RepoSnapshot {
  const status = computeFileStatus(state);
  const maxRecent = meta.maxRecentCommands ?? DEFAULT_MAX_RECENT_COMMANDS;
  const recentCommands =
    maxRecent > 0 ? state.commandLog.slice(-maxRecent) : [];

  return {
    lab_id: meta.labId ?? DEFAULT_LAB_ID,
    lab_title: meta.labTitle ?? DEFAULT_LAB_TITLE,
    branch: getCurrentBranchLabel(state),
    head_commit: state.refs.headCommit ?? "",
    detached_head: state.refs.detached,
    staged_files: status.staged,
    unstaged_files: status.unstaged,
    untracked_files: status.untracked,
    conflicted_files: status.conflicted,
    recent_commands: recentCommands,
  };
}
