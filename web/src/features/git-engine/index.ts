export type {
  BisectState,
  CommitHash,
  ConflictKind,
  ConflictOperation,
  ConflictState,
  CreateRepoOptions,
  FileStatusSummary,
  GitCommandResult,
  GitCommit,
  GitConfig,
  GitRefState,
  GitRepoMeta,
  GitRepoState,
  HookConfig,
  HookName,
  MergeType,
  ParsedCommand,
  PullRequest,
  PullType,
  RebaseTodoAction,
  RebaseTodoItem,
  ReflogEntry,
  RemoteState,
  RepoSnapshot,
  ResetEvent,
  ResetMode,
  ShellRedirect,
  StashEntry,
  SubmoduleEntry,
  TagObject,
  WorktreeEntry,
} from "./types.ts";

export { createEmptyRepo, createInitializedRepo } from "./lib/state.ts";
export { executeCommand } from "./lib/execute.ts";
export { applyRebaseTodo } from "./lib/commands/history/index.ts";
export { isIgnored, matchIgnoreRule, type IgnoreMatch } from "./lib/ignore.ts";
export { runHook, type HookResult } from "./lib/hooks.ts";
export { toRepoSnapshot, type RepoSnapshotMeta } from "./lib/snapshot.ts";
export { useGitRepo, type UseGitRepoResult } from "./hooks/useGitRepo.ts";
