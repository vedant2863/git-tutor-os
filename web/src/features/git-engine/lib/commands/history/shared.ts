import type {
  ConflictKind,
  GitCommandResult,
  GitRepoState,
} from "../../../types.ts";
import { getHeadTree, ok, withConflict } from "../../state.ts";

export const MESSAGE_VALUE_FLAGS = new Set(["m", "message"]);
export const REBASE_VALUE_FLAGS = new Set(["onto", "m", "message"]);

export function copyUntracked(
  state: GitRepoState,
  targetTree: Readonly<Record<string, string>>,
): Record<string, string> {
  const headTree = getHeadTree(state);
  const nextWorking: Record<string, string> = { ...targetTree };
  for (const file of Object.keys(state.workingDir)) {
    const inHead = Object.hasOwn(headTree, file);
    const inIndex = Object.hasOwn(state.stagingIndex, file);
    if (!inHead && !inIndex && !Object.hasOwn(nextWorking, file)) {
      nextWorking[file] = state.workingDir[file];
    }
  }
  return nextWorking;
}

export function buildCleanIndex(
  mergedTree: Readonly<Record<string, string>>,
  conflictFiles: readonly string[],
): Record<string, string> {
  const conflicted = new Set(conflictFiles);
  const nextIndex: Record<string, string> = {};
  for (const file of Object.keys(mergedTree)) {
    if (!conflicted.has(file)) {
      nextIndex[file] = mergedTree[file];
    }
  }
  return nextIndex;
}

export function addUnique(
  list: readonly string[],
  value: string,
): readonly string[] {
  return list.includes(value) ? list : [...list, value];
}

export function checkConflictsResolved(state: GitRepoState): string | null {
  if (state.conflictFiles.length > 0) {
    const first = state.conflictFiles[0];
    return `error: Committing is not possible because you have unmerged files.\nhint: Fix them up in the work tree, and then use 'git add ${first}'`;
  }
  return null;
}

export function formatConflictLines(
  conflictFiles: readonly string[],
  conflictKinds?: Readonly<Record<string, ConflictKind>>,
): string[] {
  return conflictFiles.map((file) => {
    const kind = conflictKinds?.[file] ?? "content";
    return `CONFLICT (${kind}): Merge conflict in ${file}`;
  });
}

export function formatConflictOutput(
  conflictFiles: readonly string[],
  conflictKinds?: Readonly<Record<string, ConflictKind>>,
): string {
  const lines = formatConflictLines(conflictFiles, conflictKinds);
  lines.push("Automatic merge failed; fix conflicts and then commit the result.");
  return lines.join("\n");
}

export function abortToHead(
  state: GitRepoState,
  label: string,
): GitCommandResult {
  const headTree = getHeadTree(state);
  const nextState: GitRepoState = {
    ...state,
    workingDir: copyUntracked(state, headTree),
    stagingIndex: { ...headTree },
    ...withConflict(null),
  };
  return ok(nextState, `Aborted ${label}.`);
}
