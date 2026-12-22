export type {
  BisectState,
  CommitHash,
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
  MergeType,
  ParsedCommand,
  PullType,
  ReflogEntry,
  RemoteState,
  RepoSnapshot,
  ResetEvent,
  ResetMode,
  ShellRedirect,
  StashEntry,
  WorktreeEntry,
} from "./types.ts";

export { createEmptyRepo, createInitializedRepo } from "./lib/state.ts";
export { executeCommand } from "./lib/execute.ts";
export { toRepoSnapshot, type RepoSnapshotMeta } from "./lib/snapshot.ts";
export { useGitRepo, type UseGitRepoResult } from "./hooks/useGitRepo.ts";
