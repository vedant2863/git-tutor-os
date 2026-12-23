import type { CommitHash, GitCommandResult, GitRepoState } from "../../types.ts";
import { runHook } from "../hooks.ts";
import { getStringFlag, hasFlag, parseArgs } from "../parser.ts";
import { resolveRef, syncMainWorktree, updateHead } from "../refs.ts";
import {
  appendReflog,
  computeFileStatus,
  fail,
  getHeadTree,
  hasConflictMarkers,
  makeCommit,
  normalizePath,
  ok,
  requireInitialized,
  withConflict,
  withUpdatedMeta,
} from "../state.ts";

const RESTORE_VALUE_FLAGS = new Set(["s", "source"]);
const COMMIT_VALUE_FLAGS = new Set(["m", "message", "author"]);

export function cmdAdd(
  state: GitRepoState,
  args: readonly string[],
): GitCommandResult {
  const err = requireInitialized(state);
  if (err) return err;

  const { positionals, flags } = parseArgs(args, new Set());
  const stageAll = hasFlag(flags, "A", "all");
  const updateOnly = hasFlag(flags, "u", "update");

  if (!stageAll && !updateOnly && positionals.length === 0) {
    return fail(
      state,
      "Nothing specified, nothing added.\nMaybe you wanted to say 'git add .'?",
    );
  }

  const nextIndex: Record<string, string> = { ...state.stagingIndex };
  let remainingConflicts = [...state.conflictFiles];
  let resolvedCount = state.meta.resolvedConflicts;

  const resolveConflictFile = (file: string) => {
    if (!remainingConflicts.includes(file)) return;
    remainingConflicts = remainingConflicts.filter((f) => f !== file);
    if (
      !Object.hasOwn(state.workingDir, file) ||
      !hasConflictMarkers(state.workingDir[file])
    ) {
      resolvedCount += 1;
    }
  };

  if (stageAll || positionals.includes(".")) {
    for (const [file, content] of Object.entries(state.workingDir)) {
      nextIndex[file] = content;
      resolveConflictFile(file);
    }
    for (const file of Object.keys(state.stagingIndex)) {
      if (!Object.hasOwn(state.workingDir, file)) {
        delete nextIndex[file];
        resolveConflictFile(file);
      }
    }
  } else if (updateOnly) {
    for (const file of Object.keys(state.stagingIndex)) {
      if (Object.hasOwn(state.workingDir, file)) {
        nextIndex[file] = state.workingDir[file];
      } else {
        delete nextIndex[file];
      }
      resolveConflictFile(file);
    }
  } else {
    for (const rawPath of positionals) {
      const file = normalizePath(rawPath);
      const inWork = Object.hasOwn(state.workingDir, file);
      const inIndex = Object.hasOwn(state.stagingIndex, file);
      const inConflict = state.conflictFiles.includes(file);

      if (!inWork && !inIndex && !inConflict) {
        return fail(state, `fatal: pathspec '${rawPath}' did not match any files`);
      }

      if (inWork) {
        nextIndex[file] = state.workingDir[file];
      } else {
        delete nextIndex[file];
      }
      resolveConflictFile(file);
    }
  }

  const nextConflict = state.conflict
    ? { ...state.conflict, files: remainingConflicts }
    : null;

  const nextState: GitRepoState = {
    ...state,
    stagingIndex: nextIndex,
    ...withConflict(nextConflict),
    meta: withUpdatedMeta(state, { resolvedConflicts: resolvedCount }),
  };

  return ok(nextState, "");
}

export function cmdRestore(
  state: GitRepoState,
  args: readonly string[],
): GitCommandResult {
  const err = requireInitialized(state);
  if (err) return err;

  const dashIdx = args.indexOf("--");
  const optionArgs = dashIdx >= 0 ? args.slice(0, dashIdx) : args;
  const { positionals, flags } = parseArgs(optionArgs, RESTORE_VALUE_FLAGS);
  const paths =
    dashIdx >= 0
      ? args.slice(dashIdx + 1)
      : positionals;

  if (paths.length === 0) {
    return fail(state, "fatal: you must specify path(s) to restore");
  }

  const restoreStaged = hasFlag(flags, "staged", "S");
  const explicitWorktree = hasFlag(flags, "worktree", "W");
  const restoreWorktree = explicitWorktree || !restoreStaged;
  const sourceFlag = getStringFlag(flags, "s", "source");

  let sourceTree: Readonly<Record<string, string>>;
  if (sourceFlag) {
    const hash = resolveRef(state, sourceFlag);
    if (!hash) {
      return fail(state, `fatal: could not resolve '${sourceFlag}'`);
    }
    sourceTree = state.commits[hash].tree;
  } else {
    sourceTree = restoreStaged ? getHeadTree(state) : state.stagingIndex;
  }

  const targetPaths =
    paths.includes(".")
      ? [
          ...new Set([
            ...Object.keys(sourceTree),
            ...Object.keys(restoreStaged ? state.stagingIndex : state.workingDir),
          ]),
        ]
      : paths.map(normalizePath);

  const nextIndex: Record<string, string> = { ...state.stagingIndex };
  const nextWork: Record<string, string> = { ...state.workingDir };

  for (const file of targetPaths) {
    const inSource = Object.hasOwn(sourceTree, file);
    const inIndex = Object.hasOwn(state.stagingIndex, file);
    const inWork = Object.hasOwn(state.workingDir, file);

    if (!paths.includes(".") && !inSource && !inIndex && !inWork) {
      return fail(state, `error: pathspec '${file}' did not match any file(s) known to git`);
    }

    if (restoreStaged) {
      if (inSource) nextIndex[file] = sourceTree[file];
      else delete nextIndex[file];
    }

    if (restoreWorktree) {
      if (inSource) nextWork[file] = sourceTree[file];
      else if (inIndex || inWork) delete nextWork[file];
    }
  }

  return ok(
    { ...state, stagingIndex: nextIndex, workingDir: nextWork },
    "",
  );
}

export function cmdRm(
  state: GitRepoState,
  args: readonly string[],
): GitCommandResult {
  const err = requireInitialized(state);
  if (err) return err;

  const { positionals, flags } = parseArgs(args, new Set());
  if (positionals.length === 0) {
    return fail(state, "usage: git rm [--cached] <file>...");
  }

  const cachedOnly = hasFlag(flags, "cached");
  const nextIndex: Record<string, string> = { ...state.stagingIndex };
  const nextWork: Record<string, string> = { ...state.workingDir };
  const removed: string[] = [];

  for (const rawPath of positionals) {
    const file = normalizePath(rawPath);
    if (!Object.hasOwn(state.stagingIndex, file)) {
      return fail(state, `fatal: pathspec '${rawPath}' did not match any files`);
    }
    delete nextIndex[file];
    if (!cachedOnly) {
      delete nextWork[file];
    }
    removed.push(`rm '${file}'`);
  }

  return ok(
    { ...state, stagingIndex: nextIndex, workingDir: nextWork },
    removed.join("\n"),
  );
}

export function cmdCommit(
  state: GitRepoState,
  args: readonly string[],
): GitCommandResult {
  const err = requireInitialized(state);
  if (err) return err;

  const { flags } = parseArgs(args, COMMIT_VALUE_FLAGS);
  const autoStage = hasFlag(flags, "a", "all");
  const amend = hasFlag(flags, "amend");
  const allowEmpty = hasFlag(flags, "allow-empty");
  let message = getStringFlag(flags, "m", "message");

  if (state.conflictFiles.length > 0) {
    return fail(
      state,
      "error: Committing is not possible because you have unmerged files.\nhint: Fix them up in the work tree, and then use 'git add <file>'",
    );
  }

  let workingIndex: Record<string, string> = { ...state.stagingIndex };
  if (autoStage) {
    for (const file of Object.keys(state.stagingIndex)) {
      if (Object.hasOwn(state.workingDir, file)) {
        workingIndex[file] = state.workingDir[file];
      } else {
        delete workingIndex[file];
      }
    }
  }

  const headCommitHash = state.refs.headCommit;
  const headCommit = headCommitHash ? state.commits[headCommitHash] : null;
  const activeConflict = state.conflict;
  const isCompletingMerge =
    activeConflict?.operation === "merge" && state.conflictFiles.length === 0;

  if (amend && !headCommit) {
    return fail(state, "fatal: You have nothing to amend.");
  }

  if (isCompletingMerge && !message) {
    message = `Merge branch '${activeConflict.sourceRef}'`;
  } else if (amend && !message) {
    message = headCommit!.message;
  }

  if (!message || message.trim().length === 0) {
    return fail(
      state,
      "Aborting commit due to empty commit message. Use -m \"<message>\".",
    );
  }

  const tempState: GitRepoState = { ...state, stagingIndex: workingIndex };
  const status = computeFileStatus(tempState);
  const hasStagedChanges = status.staged.length > 0;

  if (!hasStagedChanges && !allowEmpty && !amend && !isCompletingMerge) {
    if (status.unstaged.length > 0) {
      return fail(state, "no changes added to commit (use \"git add\" and/or \"git commit -a\")");
    }
    if (status.untracked.length > 0) {
      return fail(state, "nothing added to commit but untracked files present (use \"git add\" to track)");
    }
    return fail(state, "nothing to commit, working tree clean");
  }

  let parents: readonly CommitHash[];
  if (amend && headCommit) {
    parents = [...headCommit.parents];
  } else if (isCompletingMerge && headCommitHash) {
    parents = [headCommitHash, activeConflict.sourceCommit];
  } else if (headCommitHash) {
    parents = [headCommitHash];
  } else {
    parents = [];
  }

  const noVerify = hasFlag(flags, "no-verify", "n");
  if (!noVerify) {
    const preCommit = runHook(state, "pre-commit");
    if (!preCommit.passed) {
      return fail(state, `hook error (pre-commit): ${preCommit.message ?? "aborted"}`);
    }
    const commitMsg = runHook(state, "commit-msg", message.trim());
    if (!commitMsg.passed) {
      return fail(state, `hook error (commit-msg): ${commitMsg.message ?? "aborted"}`);
    }
  }

  const authorFlag = getStringFlag(flags, "author");
  const { commit, nextSeq } = makeCommit(state, {
    message: message.trim(),
    parents,
    tree: workingIndex,
    author: authorFlag,
  });

  const nextRefs = updateHead(state, commit.hash);
  const reflogAction = !headCommitHash
    ? "commit (initial)"
    : amend
      ? "commit (amend)"
      : isCompletingMerge
        ? "commit (merge)"
        : "commit";

  let nextMeta = state.meta;
  let nextConflict = state.conflict;
  if (isCompletingMerge && activeConflict) {
    const merged = state.meta.mergedBranches.includes(activeConflict.sourceRef)
      ? state.meta.mergedBranches
      : [...state.meta.mergedBranches, activeConflict.sourceRef];
    nextMeta = withUpdatedMeta(state, {
      lastMergeType: "three-way",
      mergedBranches: merged,
    });
    nextConflict = null;
  } else if (
    activeConflict &&
    (activeConflict.operation === "cherry-pick" ||
      activeConflict.operation === "revert") &&
    state.conflictFiles.length === 0
  ) {
    nextMeta =
      activeConflict.operation === "cherry-pick"
        ? withUpdatedMeta(state, {
            cherryPickedCommits: [
              ...state.meta.cherryPickedCommits,
              activeConflict.sourceCommit,
            ],
          })
        : withUpdatedMeta(state, {
            revertedCommits: [
              ...state.meta.revertedCommits,
              activeConflict.sourceCommit,
            ],
          });
    nextConflict = null;
  }

  const nextState: GitRepoState = {
    ...state,
    stagingIndex: workingIndex,
    commits: { ...state.commits, [commit.hash]: commit },
    refs: nextRefs,
    worktrees: syncMainWorktree(state, nextRefs),
    reflog: appendReflog(state, commit.hash, reflogAction, commit.message),
    nextSeq,
    meta: nextMeta,
    ...withConflict(nextConflict),
  };

  const branchLabel = nextRefs.detached
    ? "detached HEAD"
    : (nextRefs.headBranch ?? state.config.defaultBranch);
  const rootLabel = !headCommitHash ? " (root-commit)" : "";
  const fileCount = status.staged.length;
  const summary =
    fileCount === 0
      ? " 0 files changed"
      : ` ${fileCount} file${fileCount === 1 ? "" : "s"} changed`;

  return ok(
    nextState,
    `[${branchLabel}${rootLabel} ${commit.shortHash}] ${commit.message}\n${summary}`,
  );
}
