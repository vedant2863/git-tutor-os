export type RepoZone = "working-dir" | "staging" | "head";

export type FileChangeStatus = "untracked" | "modified" | "staged" | "deleted" | "conflict";

export interface ZoneFileEntry {
  readonly path: string;
  readonly zone: RepoZone;
  readonly status: FileChangeStatus;
  readonly content: string;
}

export interface ConflictBlock {
  readonly id: string;
  readonly path: string;
  readonly currentContent: string;
  readonly incomingContent: string;
  readonly resolution: "unresolved" | "current" | "incoming" | "both";
}

export interface WorkspaceInspectorState {
  readonly selectedPath: string | null;
  readonly activeZone: RepoZone;
  readonly conflicts: readonly ConflictBlock[];
}
