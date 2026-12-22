export type CommitHash = string;

export interface GitCommit {
  readonly hash: CommitHash;
  readonly message: string;
  readonly parents: readonly CommitHash[];
  readonly author: string;
  readonly timestamp: number;
  readonly tree: Readonly<Record<string, string>>;
}

export interface GitRefState {
  readonly headBranch: string | null;
  readonly headCommit: CommitHash | null;
  readonly detached: boolean;
  readonly branches: Readonly<Record<string, CommitHash>>;
  readonly tags: Readonly<Record<string, CommitHash>>;
}

export interface GitRepoState {
  readonly workingDir: Readonly<Record<string, string>>;
  readonly stagingIndex: Readonly<Record<string, string>>;
  readonly commits: Readonly<Record<CommitHash, GitCommit>>;
  readonly refs: GitRefState;
  readonly conflictFiles: readonly string[];
  readonly stash: readonly string[];
}

export interface GitCommandResult {
  readonly ok: boolean;
  readonly stdout: string;
  readonly stderr: string;
  readonly nextState: GitRepoState;
}
