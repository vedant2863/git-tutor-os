import type {
  CommitHash,
  GitCommit,
  GitRefState,
  GitRepoState,
  WorktreeEntry,
} from "../types.ts";

export function getHeadBranch(state: GitRepoState): string | null {
  return state.refs.detached ? null : state.refs.headBranch;
}

export function getHeadCommit(state: GitRepoState): CommitHash | null {
  return state.refs.headCommit;
}

export function getCurrentBranchLabel(state: GitRepoState): string {
  if (!state.refs.detached && state.refs.headBranch) {
    return state.refs.headBranch;
  }
  return state.refs.headCommit ? "HEAD" : state.config.defaultBranch;
}

export function isValidRefName(name: string): boolean {
  if (!name || name === "HEAD") return false;
  if (/\s/.test(name)) return false;
  if (name.startsWith("-") || name.startsWith("/") || name.endsWith("/")) {
    return false;
  }
  if (
    name.includes("..") ||
    name.includes("~") ||
    name.includes("^") ||
    name.includes(":") ||
    name.includes("\\") ||
    name.includes("@{")
  ) {
    return false;
  }
  return true;
}

function resolveBaseRef(state: GitRepoState, ref: string): CommitHash | null {
  if (ref === "HEAD") {
    return state.refs.headCommit;
  }

  const reflogMatch = /^(?:HEAD)?@\{(\d+)\}$/.exec(ref);
  if (reflogMatch) {
    const idx = Number.parseInt(reflogMatch[1], 10);
    return state.reflog[idx]?.hash ?? null;
  }

  if (Object.hasOwn(state.refs.branches, ref)) {
    return state.refs.branches[ref];
  }

  if (Object.hasOwn(state.refs.tags, ref)) {
    return state.refs.tags[ref];
  }

  const slashIdx = ref.indexOf("/");
  if (slashIdx > 0) {
    const remoteName = ref.slice(0, slashIdx);
    const branchName = ref.slice(slashIdx + 1);
    const remote = state.remotes[remoteName];
    if (remote && Object.hasOwn(remote.branches, branchName)) {
      return remote.branches[branchName];
    }
  }

  if (Object.hasOwn(state.commits, ref)) {
    return ref;
  }

  if (/^[0-9a-f]{4,40}$/i.test(ref)) {
    const lower = ref.toLowerCase();
    const matches = Object.keys(state.commits).filter((hash) =>
      hash.toLowerCase().startsWith(lower),
    );
    if (matches.length === 1) {
      return matches[0];
    }
  }

  return null;
}

/**
 * Resolve a branch, tag, remote ref, commit hash/prefix, HEAD@{n},
 * or ancestor revision like HEAD~2 / main^2 into a full commit hash.
 */
export function resolveRef(
  state: GitRepoState,
  rawRef: string,
): CommitHash | null {
  const ref = rawRef.trim();
  if (!ref) return null;

  const direct = resolveBaseRef(state, ref);
  if (direct) return direct;

  const modifierStart = ref.search(/[~^]/);
  if (modifierStart <= 0) return null;

  const baseName = ref.slice(0, modifierStart);
  const modifiers = ref.slice(modifierStart);
  let current = resolveBaseRef(state, baseName);
  if (!current) return null;

  const tokenRe = /([~^])(\d*)/g;
  let match: RegExpExecArray | null;
  let consumed = 0;

  while ((match = tokenRe.exec(modifiers)) !== null) {
    if (match.index !== consumed) return null;
    consumed = tokenRe.lastIndex;

    const op = match[1];
    const num = match[2] ? Number.parseInt(match[2], 10) : 1;

    if (op === "~") {
      for (let i = 0; i < num; i += 1) {
        const commit = state.commits[current];
        if (!commit || commit.parents.length === 0) return null;
        current = commit.parents[0];
      }
    } else {
      if (num === 0) continue;
      const commit = state.commits[current];
      const parent = commit?.parents[num - 1];
      if (!parent) return null;
      current = parent;
    }
  }

  return consumed === modifiers.length ? current : null;
}

export function updateHead(
  state: GitRepoState,
  targetHash: CommitHash,
  options: { readonly branch?: string | null; readonly detached?: boolean } = {},
): GitRefState {
  const { refs } = state;

  if (options.detached) {
    return {
      ...refs,
      headBranch: null,
      headCommit: targetHash,
      detached: true,
    };
  }

  if (options.branch) {
    return {
      ...refs,
      headBranch: options.branch,
      headCommit: targetHash,
      detached: false,
      branches: {
        ...refs.branches,
        [options.branch]: targetHash,
      },
    };
  }

  if (!refs.detached && refs.headBranch) {
    return {
      ...refs,
      headCommit: targetHash,
      branches: {
        ...refs.branches,
        [refs.headBranch]: targetHash,
      },
    };
  }

  return {
    ...refs,
    headCommit: targetHash,
  };
}

export function syncMainWorktree(
  state: GitRepoState,
  refs: GitRefState = state.refs,
): readonly WorktreeEntry[] {
  if (state.worktrees.length === 0) {
    return [
      {
        path: "/repo",
        branch: refs.detached ? null : refs.headBranch,
        commitHash: refs.headCommit,
        detached: refs.detached,
        isMain: true,
      },
    ];
  }
  return state.worktrees.map((wt) =>
    wt.isMain
      ? {
          ...wt,
          branch: refs.detached ? null : refs.headBranch,
          commitHash: refs.headCommit,
          detached: refs.detached,
        }
      : wt,
  );
}

export function getCommitAncestors(
  state: GitRepoState,
  startHash: CommitHash | null,
): Set<CommitHash> {
  const visited = new Set<CommitHash>();
  if (!startHash) return visited;

  const stack: CommitHash[] = [startHash];
  while (stack.length > 0) {
    const hash = stack.pop();
    if (!hash || visited.has(hash)) continue;
    visited.add(hash);
    const commit = state.commits[hash];
    if (!commit) continue;
    for (const parent of commit.parents) {
      if (!visited.has(parent)) {
        stack.push(parent);
      }
    }
  }
  return visited;
}

export function isAncestor(
  state: GitRepoState,
  ancestorHash: CommitHash,
  descendantHash: CommitHash,
): boolean {
  if (ancestorHash === descendantHash) return true;
  return getCommitAncestors(state, descendantHash).has(ancestorHash);
}

export function findMergeBase(
  state: GitRepoState,
  hashA: CommitHash,
  hashB: CommitHash,
): CommitHash | null {
  if (hashA === hashB) return hashA;
  const ancestorsA = getCommitAncestors(state, hashA);
  const queue: CommitHash[] = [hashB];
  const seen = new Set<CommitHash>();

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || seen.has(current)) continue;
    seen.add(current);
    if (ancestorsA.has(current)) return current;
    const commit = state.commits[current];
    if (!commit) continue;
    for (const parent of commit.parents) {
      if (!seen.has(parent)) queue.push(parent);
    }
  }
  return null;
}

export function walkHistory(
  state: GitRepoState,
  startHash: CommitHash | null,
  options: { readonly maxCount?: number; readonly firstParent?: boolean } = {},
): readonly GitCommit[] {
  if (!startHash || !state.commits[startHash]) return [];

  const result: GitCommit[] = [];
  const seen = new Set<CommitHash>([startHash]);
  const frontier: GitCommit[] = [state.commits[startHash]];
  const limit = options.maxCount ?? Number.POSITIVE_INFINITY;

  while (frontier.length > 0 && result.length < limit) {
    frontier.sort((a, b) => {
      if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
      return b.hash.localeCompare(a.hash);
    });
    const next = frontier.shift();
    if (!next) break;
    result.push(next);

    const parents = options.firstParent
      ? next.parents.slice(0, 1)
      : next.parents;
    for (const parentHash of parents) {
      if (!seen.has(parentHash) && state.commits[parentHash]) {
        seen.add(parentHash);
        frontier.push(state.commits[parentHash]);
      }
    }
  }

  return result;
}

/**
 * Return commits reachable from tipHash that are not reachable from baseHash,
 * ordered oldest-first for sequential replay (rebase / cherry-pick).
 */
export function listCommitsBetween(
  state: GitRepoState,
  baseHash: CommitHash | null,
  tipHash: CommitHash,
): readonly GitCommit[] {
  const excluded = getCommitAncestors(state, baseHash);
  const visited = new Set<CommitHash>();
  const ordered: GitCommit[] = [];

  function visit(hash: CommitHash): void {
    if (visited.has(hash) || excluded.has(hash)) return;
    const commit = state.commits[hash];
    if (!commit) return;
    visited.add(hash);
    for (const parent of commit.parents) {
      visit(parent);
    }
    ordered.push(commit);
  }

  visit(tipHash);
  return ordered;
}

export function getDecorations(
  state: GitRepoState,
  hash: CommitHash,
): readonly string[] {
  const labels: string[] = [];
  const { refs } = state;

  if (refs.headCommit === hash) {
    if (!refs.detached && refs.headBranch) {
      labels.push(`HEAD -> ${refs.headBranch}`);
    } else {
      labels.push("HEAD");
    }
  }

  for (const branch of Object.keys(refs.branches).sort()) {
    if (refs.branches[branch] !== hash) continue;
    if (!refs.detached && refs.headBranch === branch) continue;
    labels.push(branch);
  }

  for (const remoteName of Object.keys(state.remotes).sort()) {
    const remote = state.remotes[remoteName];
    for (const branch of Object.keys(remote.branches).sort()) {
      if (remote.branches[branch] === hash) {
        labels.push(`${remoteName}/${branch}`);
      }
    }
  }

  for (const tag of Object.keys(refs.tags).sort()) {
    if (refs.tags[tag] === hash) {
      labels.push(`tag: ${tag}`);
    }
  }

  return labels;
}
