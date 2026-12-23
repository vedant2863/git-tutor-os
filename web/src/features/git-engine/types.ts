export type CommitHash = string;

export interface GitCommit {
  readonly hash: CommitHash;
  readonly shortHash: string;
  readonly message: string;
  readonly parents: readonly CommitHash[];
  readonly author: string;
  readonly timestamp: number;
  readonly tree: Readonly<Record<string, string>>;
  readonly isBad?: boolean;
}

export interface TagObject {
  readonly name: string;
  readonly hash: CommitHash;
  readonly annotated: boolean;
  readonly message: string;
  readonly tagger: string;
  readonly timestamp: number;
}

export interface GitRefState {
  readonly headBranch: string | null;
  readonly headCommit: CommitHash | null;
  readonly detached: boolean;
  readonly branches: Readonly<Record<string, CommitHash>>;
  readonly tags: Readonly<Record<string, CommitHash>>;
  readonly tagObjects?: Readonly<Record<string, TagObject>>;
}

export interface StashEntry {
  readonly index: number;
  readonly message: string;
  readonly branch: string;
  readonly commitHash: CommitHash | null;
  readonly workingDir: Readonly<Record<string, string>>;
  readonly stagingIndex: Readonly<Record<string, string>>;
  readonly timestamp: number;
}

export interface ReflogEntry {
  readonly index: number;
  readonly hash: CommitHash;
  readonly shortHash: string;
  readonly action: string;
  readonly message: string;
  readonly timestamp: number;
}

export type ConflictOperation =
  | "merge"
  | "rebase"
  | "cherry-pick"
  | "revert"
  | "stash-apply";

export type ConflictKind = "content" | "add/add";

export type RebaseTodoAction =
  | "pick"
  | "reword"
  | "edit"
  | "squash"
  | "fixup"
  | "drop";

export interface RebaseTodoItem {
  readonly action: RebaseTodoAction;
  readonly commitHash: CommitHash;
  readonly message?: string;
}

export interface ConflictState {
  readonly operation: ConflictOperation;
  readonly sourceRef: string;
  readonly targetBranch: string | null;
  readonly sourceCommit: CommitHash;
  readonly baseCommit: CommitHash | null;
  readonly files: readonly string[];
  readonly conflictKinds?: Readonly<Record<string, ConflictKind>>;
  readonly ontoCommit?: CommitHash;
  readonly remainingCommits?: readonly CommitHash[];
  readonly rebaseTodo?: readonly RebaseTodoItem[];
  readonly pausedForEdit?: boolean;
  readonly originalHead?: CommitHash | null;
  readonly originalBranch?: string | null;
  readonly squash?: boolean;
}

export interface BisectState {
  readonly active: boolean;
  readonly bad: CommitHash | null;
  readonly good: readonly CommitHash[];
  readonly candidates: readonly CommitHash[];
  readonly current: CommitHash | null;
  readonly steps: number;
  readonly culprit: CommitHash | null;
}

export interface WorktreeEntry {
  readonly path: string;
  readonly branch: string | null;
  readonly commitHash: CommitHash | null;
  readonly detached: boolean;
  readonly isMain: boolean;
  readonly prunable?: boolean;
}

export interface PullRequest {
  readonly id: number;
  readonly title: string;
  readonly sourceBranch: string;
  readonly targetBranch: string;
  readonly status: "open" | "merged" | "closed";
  readonly author: string;
  readonly approvals: readonly string[];
}

export interface RemoteState {
  readonly name: string;
  readonly url: string;
  readonly branches: Readonly<Record<string, CommitHash>>;
  readonly tags?: Readonly<Record<string, CommitHash>>;
  readonly protectedBranches?: readonly string[];
  readonly pullRequests?: readonly PullRequest[];
  readonly trackingBranch?: string;
  readonly lastFetch?: number;
  readonly lastPush?: number;
}

export interface SubmoduleEntry {
  readonly name: string;
  readonly path: string;
  readonly url: string;
  readonly commitHash: CommitHash;
  readonly initialized: boolean;
}

export type HookName = "pre-commit" | "commit-msg";

export interface HookConfig {
  readonly enabled: boolean;
  readonly shouldFail?: boolean;
  readonly message?: string;
  readonly rejectPattern?: string;
}

export interface GitConfig {
  readonly userName: string;
  readonly userEmail: string;
  readonly defaultBranch: string;
}

export type ResetMode = "soft" | "mixed" | "hard";

export interface ResetEvent {
  readonly mode: ResetMode;
  readonly from: CommitHash | null;
  readonly to: CommitHash;
  readonly timestamp: number;
}

export type MergeType = "none" | "fast-forward" | "three-way" | "no-ff";

export type PullType =
  | "none"
  | "fast-forward"
  | "merge"
  | "rebase"
  | "up-to-date";

export interface GitRepoMeta {
  readonly lastMergeType: MergeType;
  readonly mergedBranches: readonly string[];
  readonly resetEvents: readonly ResetEvent[];
  readonly cherryPickedCommits: readonly CommitHash[];
  readonly revertedCommits: readonly CommitHash[];
  readonly rebasedBranches: readonly string[];
  readonly squashedCommits: number;
  readonly bisectCulprit: CommitHash | null;
  readonly forcePushed: boolean;
  readonly lastPushForceWithLease: boolean;
  readonly lastPullType: PullType;
  readonly resolvedConflicts: number;
}

export interface GitRepoState {
  readonly initialized: boolean;
  readonly workingDir: Readonly<Record<string, string>>;
  readonly stagingIndex: Readonly<Record<string, string>>;
  readonly commits: Readonly<Record<CommitHash, GitCommit>>;
  readonly refs: GitRefState;
  readonly stash: readonly StashEntry[];
  readonly reflog: readonly ReflogEntry[];
  readonly conflict: ConflictState | null;
  readonly conflictFiles: readonly string[];
  readonly bisect: BisectState | null;
  readonly worktrees: readonly WorktreeEntry[];
  readonly remotes: Readonly<Record<string, RemoteState>>;
  readonly submodules?: Readonly<Record<string, SubmoduleEntry>>;
  readonly hooks?: Readonly<Partial<Record<HookName, HookConfig>>>;
  readonly config: GitConfig;
  readonly commandLog: readonly string[];
  readonly nextSeq: number;
  readonly meta: GitRepoMeta;
}

export interface GitCommandResult {
  readonly ok: boolean;
  readonly stdout: string;
  readonly stderr: string;
  readonly nextState: GitRepoState;
}

/** Point-in-time repo snapshot matching agent/src/ducky_agent/domain/models.py. */
export interface RepoSnapshot {
  readonly lab_id: string;
  readonly lab_title: string;
  readonly branch: string;
  readonly head_commit: string;
  readonly detached_head: boolean;
  readonly staged_files: readonly string[];
  readonly unstaged_files: readonly string[];
  readonly untracked_files: readonly string[];
  readonly conflicted_files: readonly string[];
  readonly recent_commands: readonly string[];
}

export interface FileStatusSummary {
  readonly staged: readonly string[];
  readonly stagedAdded: readonly string[];
  readonly stagedModified: readonly string[];
  readonly stagedDeleted: readonly string[];
  readonly unstaged: readonly string[];
  readonly unstagedModified: readonly string[];
  readonly unstagedDeleted: readonly string[];
  readonly untracked: readonly string[];
  readonly conflicted: readonly string[];
}

export interface ShellRedirect {
  readonly operator: ">" | ">>";
  readonly target: string;
  readonly beforeTokens: readonly string[];
}

export interface ParsedCommand {
  readonly raw: string;
  readonly tokens: readonly string[];
  readonly program: string;
  readonly subcommand: string;
  readonly args: readonly string[];
  readonly positionals: readonly string[];
  readonly flags: Readonly<Record<string, boolean | string>>;
  readonly redirect: ShellRedirect | null;
}

export interface CreateRepoOptions {
  readonly initialized?: boolean;
  readonly defaultBranch?: string;
  readonly userName?: string;
  readonly userEmail?: string;
  readonly workingDir?: Readonly<Record<string, string>>;
  readonly remotes?: Readonly<Record<string, RemoteState>>;
}
