import type { CommitHash, GitRepoState } from "../../git-engine/types.ts";
import type {
  CommitFileChange,
  DagEdgeLayout,
  DagLayout,
  DagNodeLayout,
  DagOptions,
  DagTagBadge,
} from "../types.ts";

const LANE_COLORS = [
  "#60a5fa", // cobalt (main)
  "#34d399", // emerald (feature)
  "#fbbf24", // amber (tag/topic)
  "#f472b6", // fuchsia (topic)
  "#a78bfa", // violet (hotfix)
  "#22d3ee", // cyan (experiment)
] as const;

const ORPHAN_COLOR = "#6e7681";
const COL_WIDTH = 44;
const ROW_HEIGHT = 58;
const PADDING_X = 32;
const PADDING_Y = 34;
const LABEL_SPACE = 360;

function collectReachable(state: GitRepoState): Set<CommitHash> {
  const reachable = new Set<CommitHash>();
  const stack: CommitHash[] = [];

  if (state.refs.headCommit && Object.hasOwn(state.commits, state.refs.headCommit)) {
    stack.push(state.refs.headCommit);
  }
  for (const hash of Object.values(state.refs.branches)) {
    if (Object.hasOwn(state.commits, hash)) stack.push(hash);
  }
  for (const hash of Object.values(state.refs.tags)) {
    if (Object.hasOwn(state.commits, hash)) stack.push(hash);
  }
  for (const remote of Object.values(state.remotes)) {
    for (const hash of Object.values(remote.branches)) {
      if (Object.hasOwn(state.commits, hash)) stack.push(hash);
    }
    for (const hash of Object.values(remote.tags ?? {})) {
      if (Object.hasOwn(state.commits, hash)) stack.push(hash);
    }
  }
  for (const wt of state.worktrees) {
    if (wt.commitHash && Object.hasOwn(state.commits, wt.commitHash)) {
      stack.push(wt.commitHash);
    }
  }

  while (stack.length > 0) {
    const hash = stack.pop()!;
    if (reachable.has(hash)) continue;
    reachable.add(hash);
    const commit = state.commits[hash];
    if (!commit) continue;
    for (const parent of commit.parents) {
      if (Object.hasOwn(state.commits, parent) && !reachable.has(parent)) {
        stack.push(parent);
      }
    }
  }

  return reachable;
}

function resolveHighlightedHash(
  state: GitRepoState,
  highlightedRef: string | null | undefined,
): CommitHash | null {
  if (!highlightedRef) return null;
  if (highlightedRef === "HEAD") return state.refs.headCommit;
  if (Object.hasOwn(state.commits, highlightedRef)) return highlightedRef;
  if (Object.hasOwn(state.refs.branches, highlightedRef)) {
    return state.refs.branches[highlightedRef];
  }
  if (Object.hasOwn(state.refs.tags, highlightedRef)) {
    return state.refs.tags[highlightedRef];
  }
  const slashIdx = highlightedRef.indexOf("/");
  if (slashIdx > 0) {
    const remoteName = highlightedRef.slice(0, slashIdx);
    const remoteBranch = highlightedRef.slice(slashIdx + 1);
    const remoteHash = state.remotes[remoteName]?.branches[remoteBranch];
    if (remoteHash) return remoteHash;
  }
  // Support short hash prefix match
  if (highlightedRef.length >= 4) {
    const match = Object.keys(state.commits).find((hash) =>
      hash.startsWith(highlightedRef),
    );
    if (match) return match;
  }
  return null;
}

function topologicalSort(
  state: GitRepoState,
  hashes: readonly CommitHash[],
  reachable: ReadonlySet<CommitHash>,
): CommitHash[] {
  const included = new Set(hashes);
  const childrenByHash = new Map<CommitHash, CommitHash[]>();

  for (const hash of hashes) {
    const commit = state.commits[hash];
    if (!commit) continue;
    for (const parent of commit.parents) {
      if (!included.has(parent)) continue;
      const list = childrenByHash.get(parent) ?? [];
      list.push(hash);
      childrenByHash.set(parent, list);
    }
  }

  const ordered = [...hashes].sort((a, b) => {
    const rA = reachable.has(a) ? 0 : 1;
    const rB = reachable.has(b) ? 0 : 1;
    if (rA !== rB) return rA - rB;
    return state.commits[b].timestamp - state.commits[a].timestamp;
  });

  const result: CommitHash[] = [];
  const visited = new Set<CommitHash>();
  const visiting = new Set<CommitHash>();

  function visit(hash: CommitHash): void {
    if (visited.has(hash) || visiting.has(hash)) return;
    visiting.add(hash);
    const children = childrenByHash.get(hash) ?? [];
    for (const child of children) {
      visit(child);
    }
    visiting.delete(hash);
    visited.add(hash);
    result.push(hash);
  }

  for (const hash of ordered) {
    visit(hash);
  }

  return result;
}

function computeMainChain(state: GitRepoState): Set<CommitHash> {
  const mainTip = state.refs.branches.main ?? state.refs.branches.master;
  const chain = new Set<CommitHash>();
  let cursor: CommitHash | undefined = mainTip;
  while (cursor && Object.hasOwn(state.commits, cursor) && !chain.has(cursor)) {
    chain.add(cursor);
    cursor = state.commits[cursor].parents[0];
  }
  return chain;
}

/**
 * Compute a pure, deterministic topological DAG layout for `GitRepoState`.
 * Zero React/DOM imports so Node unit tests can execute directly.
 */
export function layoutCommitGraph(
  state: GitRepoState,
  options: DagOptions = {},
): DagLayout {
  const showOrphans = options.showOrphans ?? true;
  const allHashes = Object.keys(state.commits);

  if (allHashes.length === 0) {
    return {
      nodes: [],
      edges: [],
      width: 420,
      height: 160,
      laneCount: 0,
      orphanCount: 0,
    };
  }

  const reachable = collectReachable(state);
  const orphanCount = allHashes.filter((hash) => !reachable.has(hash)).length;
  const visibleHashes = showOrphans
    ? allHashes
    : allHashes.filter((hash) => reachable.has(hash));

  if (visibleHashes.length === 0) {
    return {
      nodes: [],
      edges: [],
      width: 420,
      height: 160,
      laneCount: 0,
      orphanCount,
    };
  }

  const sorted = topologicalSort(state, visibleHashes, reachable);
  const mainChain = computeMainChain(state);
  const hasMainChain = mainChain.size > 0;

  const laneByHash = new Map<CommitHash, number>();
  const activeLanes: Array<CommitHash | null> = [];

  const allocateFreeLane = (minLane: number): number => {
    for (let i = minLane; i < activeLanes.length; i += 1) {
      if (activeLanes[i] === null) return i;
    }
    while (activeLanes.length < minLane) {
      activeLanes.push(null);
    }
    activeLanes.push(null);
    return activeLanes.length - 1;
  };

  for (const hash of sorted) {
    const commit = state.commits[hash];
    let lane: number;

    if (mainChain.has(hash)) {
      lane = 0;
      activeLanes[0] = hash;
    } else {
      const existing = activeLanes.indexOf(hash);
      if (existing !== -1) {
        lane = existing;
      } else {
        lane = allocateFreeLane(hasMainChain ? 1 : 0);
      }
    }

    laneByHash.set(hash, lane);
    activeLanes[lane] = null;

    const firstParent = commit.parents[0];
    if (firstParent && Object.hasOwn(state.commits, firstParent)) {
      if (mainChain.has(firstParent)) {
        activeLanes[0] = firstParent;
      } else if (!activeLanes.includes(firstParent)) {
        activeLanes[lane] = firstParent;
      }
    }
  }

  // Compact lane indexes while keeping mainChain pinned at lane 0.
  const usedLanes = [...new Set(laneByHash.values())].sort((a, b) => a - b);
  const compactMap = new Map<number, number>();
  usedLanes.forEach((rawLane, idx) => compactMap.set(rawLane, idx));

  const branchesByHash = new Map<CommitHash, string[]>();
  for (const [name, hash] of Object.entries(state.refs.branches)) {
    const list = branchesByHash.get(hash) ?? [];
    list.push(name);
    branchesByHash.set(hash, list);
  }

  const remotesByHash = new Map<CommitHash, string[]>();
  for (const [remoteName, remote] of Object.entries(state.remotes)) {
    for (const [branchName, hash] of Object.entries(remote.branches)) {
      const list = remotesByHash.get(hash) ?? [];
      list.push(`${remoteName}/${branchName}`);
      remotesByHash.set(hash, list);
    }
  }

  const tagsByHash = new Map<CommitHash, DagTagBadge[]>();
  for (const [name, hash] of Object.entries(state.refs.tags)) {
    const meta = state.refs.tagObjects?.[name];
    const list = tagsByHash.get(hash) ?? [];
    list.push({
      name,
      annotated: Boolean(meta?.annotated),
      ...(meta?.annotated ? { message: meta.message } : {}),
    });
    tagsByHash.set(hash, list);
  }

  const worktreesByHash = new Map<CommitHash, string[]>();
  for (const wt of state.worktrees) {
    if (!wt.isMain && wt.commitHash) {
      const list = worktreesByHash.get(wt.commitHash) ?? [];
      const shortName = wt.path.split("/").pop() || wt.path;
      list.push(wt.prunable ? `${shortName} (prunable)` : shortName);
      worktreesByHash.set(wt.commitHash, list);
    }
  }

  const highlightedHash = resolveHighlightedHash(state, options.highlightedRef);
  const laneCount = Math.max(1, compactMap.size);

  const nodes: DagNodeLayout[] = sorted.map((hash, row) => {
    const commit = state.commits[hash];
    const lane = compactMap.get(laneByHash.get(hash) ?? 0) ?? 0;
    const isOrphan = !reachable.has(hash);
    const isHead = state.refs.headCommit === hash;
    const color = isOrphan
      ? ORPHAN_COLOR
      : LANE_COLORS[lane % LANE_COLORS.length];

    return {
      hash,
      shortHash: commit.shortHash,
      message: commit.message,
      author: commit.author,
      timestamp: commit.timestamp,
      parents: commit.parents,
      lane,
      row,
      x: PADDING_X + lane * COL_WIDTH,
      y: PADDING_Y + row * ROW_HEIGHT,
      color,
      branches: (branchesByHash.get(hash) ?? []).sort(),
      remoteBranches: (remotesByHash.get(hash) ?? []).sort(),
      tags: (tagsByHash.get(hash) ?? []).sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
      worktrees: (worktreesByHash.get(hash) ?? []).sort(),
      isHead,
      isDetachedHead: isHead && state.refs.detached,
      isOrphan,
      isBisectCurrent: Boolean(state.bisect?.active && state.bisect.current === hash),
      isBisectBad: Boolean(state.bisect?.active && state.bisect.bad === hash),
      isBisectGood: Boolean(
        state.bisect?.active && state.bisect.good.includes(hash),
      ),
      isHighlighted: highlightedHash === hash,
    };
  });

  const nodeByHash = new Map(nodes.map((node) => [node.hash, node]));
  const edges: DagEdgeLayout[] = [];

  for (const node of nodes) {
    node.parents.forEach((parentHash, idx) => {
      const parent = nodeByHash.get(parentHash);
      if (!parent) return;

      const isMerge = idx > 0;
      const isDashed = node.isOrphan || parent.isOrphan;
      const path =
        node.x === parent.x
          ? `M ${node.x} ${node.y} L ${parent.x} ${parent.y}`
          : `M ${node.x} ${node.y} C ${node.x} ${(node.y + parent.y) / 2}, ${parent.x} ${(node.y + parent.y) / 2}, ${parent.x} ${parent.y}`;

      edges.push({
        id: `${node.hash}->${parent.hash}`,
        from: node.hash,
        to: parent.hash,
        path,
        color: isMerge ? parent.color : node.color,
        lane: isMerge ? parent.lane : node.lane,
        isMerge,
        isDashed,
      });
    });
  }

  const width = PADDING_X * 2 + (laneCount - 1) * COL_WIDTH + LABEL_SPACE;
  const height = PADDING_Y * 2 + Math.max(0, nodes.length - 1) * ROW_HEIGHT + 16;

  return {
    nodes,
    edges,
    width,
    height,
    laneCount,
    orphanCount,
  };
}

/** List changed files for a commit relative to its first parent. */
export function getCommitChanges(
  state: GitRepoState,
  hash: CommitHash,
): readonly CommitFileChange[] {
  const commit = state.commits[hash];
  if (!commit) return [];
  const parentTree =
    commit.parents.length > 0
      ? (state.commits[commit.parents[0]]?.tree ?? {})
      : {};
  const allPaths = new Set([
    ...Object.keys(parentTree),
    ...Object.keys(commit.tree),
  ]);
  const changes: CommitFileChange[] = [];

  for (const path of [...allPaths].sort()) {
    const inParent = Object.hasOwn(parentTree, path);
    const inCommit = Object.hasOwn(commit.tree, path);
    if (!inParent && inCommit) {
      changes.push({ path, status: "added" });
    } else if (inParent && !inCommit) {
      changes.push({ path, status: "deleted" });
    } else if (parentTree[path] !== commit.tree[path]) {
      changes.push({ path, status: "modified" });
    }
  }
  return changes;
}
