import type {
  CommitHash,
  ConflictState,
  CreateRepoOptions,
  FileStatusSummary,
  GitCommandResult,
  GitCommit,
  GitConfig,
  GitRepoMeta,
  GitRepoState,
  ReflogEntry,
} from "../types.ts";

export const DEFAULT_USER_NAME = "Learner";
export const DEFAULT_USER_EMAIL = "learner@gittutor.local";
export const DEFAULT_BRANCH = "main";
export const DEFAULT_BASE_TIMESTAMP = 1700000000000;
export const CONFLICT_START_PREFIX = "<<<<<<<";
export const CONFLICT_MID_LINE = "=======";
export const CONFLICT_END_PREFIX = ">>>>>>>";

export function createInitialMeta(): GitRepoMeta {
  return {
    lastMergeType: "none",
    mergedBranches: [],
    resetEvents: [],
    cherryPickedCommits: [],
    revertedCommits: [],
    rebasedBranches: [],
    squashedCommits: 0,
    bisectCulprit: null,
    forcePushed: false,
    lastPushForceWithLease: false,
    lastPullType: "none",
    resolvedConflicts: 0,
  };
}

export function createEmptyRepo(options: CreateRepoOptions = {}): GitRepoState {
  const defaultBranch = options.defaultBranch ?? DEFAULT_BRANCH;
  const initialized = options.initialized ?? false;

  return {
    initialized,
    workingDir: { ...(options.workingDir ?? {}) },
    stagingIndex: {},
    commits: {},
    refs: {
      headBranch: initialized ? defaultBranch : null,
      headCommit: null,
      detached: false,
      branches: {},
      tags: {},
      tagObjects: {},
    },
    stash: [],
    reflog: [],
    conflict: null,
    conflictFiles: [],
    bisect: null,
    worktrees: initialized
      ? [
          {
            path: "/repo",
            branch: defaultBranch,
            commitHash: null,
            detached: false,
            isMain: true,
          },
        ]
      : [],
    remotes: { ...(options.remotes ?? {}) },
    submodules: {},
    hooks: {},
    config: {
      userName: options.userName ?? DEFAULT_USER_NAME,
      userEmail: options.userEmail ?? DEFAULT_USER_EMAIL,
      defaultBranch,
    },
    commandLog: [],
    nextSeq: 1,
    meta: createInitialMeta(),
  };
}

export function createInitializedRepo(
  options: Omit<CreateRepoOptions, "initialized"> = {},
): GitRepoState {
  return createEmptyRepo({ ...options, initialized: true });
}

export function nextTimestamp(state: GitRepoState): number {
  return DEFAULT_BASE_TIMESTAMP + state.nextSeq * 60_000;
}

export function shortHash(hash: CommitHash): string {
  return hash.slice(0, 7);
}

/** Deterministic pure-TS 40-char hex hash (no Node crypto / DOM deps). */
export function generateCommitHash(
  seq: number,
  message: string,
  parents: readonly CommitHash[],
  tree: Readonly<Record<string, string>>,
): CommitHash {
  const sortedEntries = Object.keys(tree)
    .sort()
    .map((key) => `${key}:${tree[key]}`)
    .join("\0");
  const payload = `${seq}|${message}|${parents.join(",")}|${sortedEntries}`;

  const lanes = [
    0x811c9dc5,
    0x9e3779b1,
    0x85ebca6b,
    0xc2b2ae35,
    0x27d4eb2f,
  ];
  for (let i = 0; i < payload.length; i += 1) {
    const code = payload.charCodeAt(i);
    for (let lane = 0; lane < lanes.length; lane += 1) {
      let h = lanes[lane] ^ (code + lane * 31 + i);
      h = Math.imul(h, 0x01000193);
      lanes[lane] = h >>> 0;
    }
  }
  return lanes.map((v) => v.toString(16).padStart(8, "0")).join("");
}

export function formatAuthor(config: GitConfig): string {
  return `${config.userName} <${config.userEmail}>`;
}

export function makeCommit(
  state: GitRepoState,
  params: {
    readonly message: string;
    readonly parents: readonly CommitHash[];
    readonly tree: Readonly<Record<string, string>>;
    readonly author?: string;
    readonly isBad?: boolean;
    readonly hash?: CommitHash;
  },
): { readonly commit: GitCommit; readonly nextSeq: number } {
  const seq = state.nextSeq;
  const hash =
    params.hash ??
    generateCommitHash(seq, params.message, params.parents, params.tree);
  const commit: GitCommit = {
    hash,
    shortHash: shortHash(hash),
    message: params.message,
    parents: [...params.parents],
    author: params.author ?? formatAuthor(state.config),
    timestamp: nextTimestamp(state),
    tree: { ...params.tree },
    ...(params.isBad ? { isBad: true } : {}),
  };
  return { commit, nextSeq: seq + 1 };
}

export function ok(
  nextState: GitRepoState,
  stdout = "",
  stderr = "",
): GitCommandResult {
  return { ok: true, stdout, stderr, nextState };
}

export function fail(
  state: GitRepoState,
  stderr: string,
  stdout = "",
): GitCommandResult {
  return { ok: false, stdout, stderr, nextState: state };
}

export function requireInitialized(
  state: GitRepoState,
): GitCommandResult | null {
  if (!state.initialized) {
    return fail(
      state,
      "fatal: not a git repository (or any of the parent directories): .git",
    );
  }
  return null;
}

export function appendReflog(
  state: GitRepoState,
  hash: CommitHash,
  action: string,
  message: string,
): readonly ReflogEntry[] {
  const entry: ReflogEntry = {
    index: 0,
    hash,
    shortHash: shortHash(hash),
    action,
    message,
    timestamp: nextTimestamp(state),
  };
  return [entry, ...state.reflog].map((item, idx) => ({
    ...item,
    index: idx,
  }));
}

export function appendCommandLog(
  state: GitRepoState,
  command: string,
): readonly string[] {
  const trimmed = command.trim();
  if (!trimmed) return state.commandLog;
  return [...state.commandLog, trimmed];
}

export function withUpdatedMeta(
  state: GitRepoState,
  patch: Partial<GitRepoMeta>,
): GitRepoMeta {
  return { ...state.meta, ...patch };
}

export function withConflict(
  conflict: ConflictState | null,
): Pick<GitRepoState, "conflict" | "conflictFiles"> {
  if (!conflict) {
    return { conflict: null, conflictFiles: [] };
  }
  const files = [...new Set(conflict.files)].sort();
  return {
    conflict: { ...conflict, files },
    conflictFiles: files,
  };
}

export function getHeadTree(
  state: GitRepoState,
): Readonly<Record<string, string>> {
  const head = state.refs.headCommit;
  if (!head) return {};
  return state.commits[head]?.tree ?? {};
}

export function normalizePath(inputPath: string): string {
  const unified = inputPath.trim().replace(/\\/g, "/");
  const stripped = unified.replace(/^(\.\/)+/, "").replace(/\/+/g, "/");
  const parts: string[] = [];
  for (const part of stripped.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      parts.pop();
    } else {
      parts.push(part);
    }
  }
  return parts.join("/");
}

export function hasConflictMarkers(content: string): boolean {
  const lines = content.split(/\r?\n/);
  return (
    lines.some((l) => l.startsWith(CONFLICT_START_PREFIX)) &&
    lines.some((l) => l === CONFLICT_MID_LINE) &&
    lines.some((l) => l.startsWith(CONFLICT_END_PREFIX))
  );
}

export function computeFileStatus(state: GitRepoState): FileStatusSummary {
  const headTree = getHeadTree(state);
  const conflictedSet = new Set(state.conflictFiles);
  const conflicted = [...conflictedSet].sort();

  const stagedAdded: string[] = [];
  const stagedModified: string[] = [];
  const stagedDeleted: string[] = [];
  const unstagedModified: string[] = [];
  const unstagedDeleted: string[] = [];
  const untracked: string[] = [];

  const allPaths = new Set([
    ...Object.keys(headTree),
    ...Object.keys(state.stagingIndex),
    ...Object.keys(state.workingDir),
  ]);

  for (const file of [...allPaths].sort()) {
    if (conflictedSet.has(file)) continue;

    const inHead = Object.hasOwn(headTree, file);
    const inIndex = Object.hasOwn(state.stagingIndex, file);
    const inWork = Object.hasOwn(state.workingDir, file);

    if (!inHead && inIndex) {
      stagedAdded.push(file);
    } else if (inHead && !inIndex) {
      stagedDeleted.push(file);
    } else if (inHead && inIndex && headTree[file] !== state.stagingIndex[file]) {
      stagedModified.push(file);
    }

    if (inIndex && !inWork) {
      unstagedDeleted.push(file);
    } else if (inIndex && inWork && state.stagingIndex[file] !== state.workingDir[file]) {
      unstagedModified.push(file);
    } else if (!inIndex && inWork) {
      untracked.push(file);
    }
  }

  const staged = [...stagedAdded, ...stagedModified, ...stagedDeleted].sort();
  const unstaged = [...unstagedModified, ...unstagedDeleted].sort();

  return {
    staged,
    stagedAdded,
    stagedModified,
    stagedDeleted,
    unstaged,
    unstagedModified,
    unstagedDeleted,
    untracked,
    conflicted,
  };
}

export function isWorkingTreeClean(state: GitRepoState): boolean {
  const summary = computeFileStatus(state);
  return (
    summary.staged.length === 0 &&
    summary.unstaged.length === 0 &&
    summary.untracked.length === 0 &&
    summary.conflicted.length === 0
  );
}
