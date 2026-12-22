import type { CommitHash } from "@/features/git-engine";

export interface DagNodeLayout {
  readonly hash: CommitHash;
  readonly x: number;
  readonly y: number;
  readonly lane: number;
  readonly label: string;
  readonly refs: readonly string[];
  readonly isHead: boolean;
  readonly isHighlighted: boolean;
}

export interface DagEdgeLayout {
  readonly from: CommitHash;
  readonly to: CommitHash;
  readonly lane: number;
  readonly isMerge: boolean;
}

export interface DagViewportState {
  readonly selectedCommit: CommitHash | null;
  readonly highlightedCommit: CommitHash | null;
  readonly showReflogEntries: boolean;
}
