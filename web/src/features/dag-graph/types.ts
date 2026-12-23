import type { CommitHash } from "../../git-engine/types.ts";

export interface DagTagBadge {
  readonly name: string;
  readonly annotated: boolean;
  readonly message?: string;
}

export interface DagNodeLayout {
  readonly hash: CommitHash;
  readonly shortHash: string;
  readonly message: string;
  readonly author: string;
  readonly timestamp: number;
  readonly parents: readonly CommitHash[];
  readonly lane: number;
  readonly row: number;
  readonly x: number;
  readonly y: number;
  readonly color: string;
  readonly branches: readonly string[];
  readonly remoteBranches: readonly string[];
  readonly tags: readonly DagTagBadge[];
  readonly worktrees: readonly string[];
  readonly isHead: boolean;
  readonly isDetachedHead: boolean;
  readonly isOrphan: boolean;
  readonly isBisectCurrent: boolean;
  readonly isBisectBad: boolean;
  readonly isBisectGood: boolean;
  readonly isHighlighted: boolean;
}

export interface DagEdgeLayout {
  readonly id: string;
  readonly from: CommitHash;
  readonly to: CommitHash;
  readonly path: string;
  readonly color: string;
  readonly lane: number;
  readonly isMerge: boolean;
  readonly isDashed: boolean;
}

export interface DagLayout {
  readonly nodes: readonly DagNodeLayout[];
  readonly edges: readonly DagEdgeLayout[];
  readonly width: number;
  readonly height: number;
  readonly laneCount: number;
  readonly orphanCount: number;
}

export interface DagOptions {
  readonly highlightedRef?: string | null;
  readonly showOrphans?: boolean;
}

export interface DagViewportState {
  readonly selectedCommit: CommitHash | null;
  readonly highlightedCommit: CommitHash | null;
  readonly showReflogEntries: boolean;
}

export interface CommitFileChange {
  readonly path: string;
  readonly status: "added" | "modified" | "deleted";
}
