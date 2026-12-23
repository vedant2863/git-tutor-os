import type { GitRepoState } from "../../git-engine/types.ts";
import type { ZoneFileEntry } from "../types.ts";

export interface RepoZoneSummary {
  readonly workingDir: readonly ZoneFileEntry[];
  readonly staging: readonly ZoneFileEntry[];
  readonly head: readonly ZoneFileEntry[];
}

/**
 * Pure 3-zone classifier mapping `GitRepoState` into Working Dir, Staging Index, and HEAD.
 */
export function classifyRepoZones(state: GitRepoState): RepoZoneSummary {
  const headCommit = state.refs.headCommit
    ? state.commits[state.refs.headCommit]
    : undefined;
  const headTree = headCommit?.tree ?? {};
  const conflicted = new Set(state.conflictFiles);

  const allPaths = new Set([
    ...Object.keys(state.workingDir),
    ...Object.keys(state.stagingIndex),
    ...Object.keys(headTree),
  ]);

  const workingDir: ZoneFileEntry[] = [];
  const staging: ZoneFileEntry[] = [];
  const head: ZoneFileEntry[] = [];

  for (const path of [...allPaths].sort()) {
    const inWork = Object.hasOwn(state.workingDir, path);
    const inStage = Object.hasOwn(state.stagingIndex, path);
    const inHead = Object.hasOwn(headTree, path);

    if (inHead) {
      head.push({
        path,
        zone: "head",
        status: "staged",
        content: headTree[path],
      });
    }

    if (inStage && (!inHead || state.stagingIndex[path] !== headTree[path])) {
      staging.push({
        path,
        zone: "staging",
        status: conflicted.has(path) ? "conflict" : "staged",
        content: state.stagingIndex[path],
      });
    } else if (!inStage && inHead && !conflicted.has(path)) {
      staging.push({
        path,
        zone: "staging",
        status: "deleted",
        content: "",
      });
    }

    if (conflicted.has(path)) {
      workingDir.push({
        path,
        zone: "working-dir",
        status: "conflict",
        content: state.workingDir[path] ?? "",
      });
    } else if (inWork && !inStage && !inHead) {
      workingDir.push({
        path,
        zone: "working-dir",
        status: "untracked",
        content: state.workingDir[path],
      });
    } else if (inWork && inStage && state.workingDir[path] !== state.stagingIndex[path]) {
      workingDir.push({
        path,
        zone: "working-dir",
        status: "modified",
        content: state.workingDir[path],
      });
    } else if (!inWork && inStage) {
      workingDir.push({
        path,
        zone: "working-dir",
        status: "deleted",
        content: "",
      });
    }
  }

  return { workingDir, staging, head };
}
