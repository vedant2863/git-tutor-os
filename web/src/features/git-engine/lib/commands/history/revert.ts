import type {
  GitCommandResult,
  GitRepoState,
  ParsedCommand,
} from "../../../types.ts";
import { threeWayMergeTrees } from "../../diff.ts";
import { getStringFlag, hasFlag, parseArgs } from "../../parser.ts";
import {
  getHeadBranch,
  getHeadCommit,
  resolveRef,
  syncMainWorktree,
  updateHead,
} from "../../refs.ts";
import {
  appendReflog,
  fail,
  makeCommit,
  ok,
  requireInitialized,
  withConflict,
  withUpdatedMeta,
} from "../../state.ts";
import {
  abortToHead,
  addUnique,
  buildCleanIndex,
  checkConflictsResolved,
  copyUntracked,
  formatConflictLines,
  MESSAGE_VALUE_FLAGS,
} from "./shared.ts";

export function cmdRevert(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { positionals, flags } = parseArgs(parsed.args, MESSAGE_VALUE_FLAGS);
  const isAbort = hasFlag(flags, "abort");
  const isContinue = hasFlag(flags, "continue");
  const noCommit = hasFlag(flags, "n", "no-commit");

  if (isAbort) {
    if (state.conflict?.operation !== "revert") {
      return fail(state, "fatal: no revert in progress");
    }
    return abortToHead(state, "revert");
  }

  if (isContinue) {
    if (state.conflict?.operation !== "revert") {
      return fail(state, "fatal: no revert in progress");
    }
    const unresolved = checkConflictsResolved(state);
    if (unresolved) return fail(state, unresolved);
    const conflict = state.conflict;
    const target = state.commits[conflict.sourceCommit];
    const headCommit = getHeadCommit(state);
    const message =
      getStringFlag(flags, "m", "message") ??
      `Revert "${target?.message ?? conflict.sourceRef}"`;
    const { commit, nextSeq } = makeCommit(state, {
      message,
      parents: headCommit ? [headCommit] : [],
      tree: state.stagingIndex,
    });
    const refs = updateHead(state, commit.hash);
    const nextState: GitRepoState = {
      ...state,
      commits: { ...state.commits, [commit.hash]: commit },
      refs,
      worktrees: syncMainWorktree(state, refs),
      workingDir: copyUntracked(state, state.stagingIndex),
      reflog: appendReflog(state, commit.hash, "revert", message),
      nextSeq,
      ...withConflict(null),
      meta: withUpdatedMeta(state, {
        revertedCommits: addUnique(
          state.meta.revertedCommits,
          conflict.sourceCommit,
        ),
      }),
    };
    return ok(nextState, `[${commit.shortHash}] ${message}`);
  }

  if (state.conflict) {
    return fail(
      state,
      "error: Reverting is not possible because you have unmerged files.",
    );
  }

  const targetRef = positionals[0];
  if (!targetRef) {
    return fail(state, "usage: git revert <commit>");
  }

  const targetHash = resolveRef(state, targetRef);
  if (!targetHash) {
    return fail(state, `fatal: bad revision '${targetRef}'`);
  }

  const target = state.commits[targetHash];
  const parentTree = target.parents[0]
    ? (state.commits[target.parents[0]]?.tree ?? {})
    : {};
  const headCommit = getHeadCommit(state);
  const oursTree = headCommit ? (state.commits[headCommit]?.tree ?? {}) : {};

  // Inverse 3-way merge: base = target.tree, theirs = parentTree.
  const { mergedTree, conflictFiles, conflictKinds } = threeWayMergeTrees(
    target.tree,
    oursTree,
    parentTree,
    `parent of ${target.shortHash} (${target.message})`,
    "HEAD",
  );

  if (conflictFiles.length > 0) {
    const nextState: GitRepoState = {
      ...state,
      workingDir: copyUntracked(state, mergedTree),
      stagingIndex: buildCleanIndex(mergedTree, conflictFiles),
      ...withConflict({
        operation: "revert",
        sourceRef: targetRef,
        targetBranch: getHeadBranch(state),
        sourceCommit: targetHash,
        baseCommit: target.parents[0] ?? null,
        files: conflictFiles,
        conflictKinds,
      }),
    };
    return {
      ok: false,
      stdout: [
        ...formatConflictLines(conflictFiles, conflictKinds),
        `error: could not revert ${target.shortHash}... ${target.message}`,
        "hint: After resolving the conflicts, mark them with 'git add <file>' and run 'git revert --continue'.",
      ].join("\n"),
      stderr: "",
      nextState,
    };
  }

  if (noCommit) {
    const nextState: GitRepoState = {
      ...state,
      workingDir: copyUntracked(state, mergedTree),
      stagingIndex: { ...mergedTree },
      meta: withUpdatedMeta(state, {
        revertedCommits: addUnique(state.meta.revertedCommits, targetHash),
      }),
    };
    return ok(
      nextState,
      `Reverted changes from ${target.shortHash} in working tree and index.`,
    );
  }

  const message =
    getStringFlag(flags, "m", "message") ?? `Revert "${target.message}"`;
  const { commit, nextSeq } = makeCommit(state, {
    message,
    parents: headCommit ? [headCommit] : [],
    tree: mergedTree,
  });
  const refs = updateHead(state, commit.hash);
  const nextState: GitRepoState = {
    ...state,
    commits: { ...state.commits, [commit.hash]: commit },
    refs,
    worktrees: syncMainWorktree(state, refs),
    workingDir: copyUntracked(state, mergedTree),
    stagingIndex: { ...mergedTree },
    reflog: appendReflog(state, commit.hash, "revert", message),
    nextSeq,
    meta: withUpdatedMeta(state, {
      revertedCommits: addUnique(state.meta.revertedCommits, targetHash),
    }),
  };
  return ok(nextState, `[${commit.shortHash}] ${message}`);
}
