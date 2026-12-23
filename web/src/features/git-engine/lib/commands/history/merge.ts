import type {
  GitCommandResult,
  GitRepoState,
  ParsedCommand,
} from "../../../types.ts";
import { threeWayMergeTrees } from "../../diff.ts";
import { getStringFlag, hasFlag, parseArgs } from "../../parser.ts";
import {
  findMergeBase,
  getHeadBranch,
  getHeadCommit,
  isAncestor,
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
  shortHash,
  withConflict,
  withUpdatedMeta,
} from "../../state.ts";
import {
  abortToHead,
  addUnique,
  buildCleanIndex,
  checkConflictsResolved,
  copyUntracked,
  formatConflictOutput,
  MESSAGE_VALUE_FLAGS,
} from "./shared.ts";

export function cmdMerge(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { positionals, flags } = parseArgs(parsed.args, MESSAGE_VALUE_FLAGS);
  const isAbort = hasFlag(flags, "abort");
  const isContinue = hasFlag(flags, "continue");
  const noFf = hasFlag(flags, "no-ff");
  const ffOnly = hasFlag(flags, "ff-only");
  const customMessage = getStringFlag(flags, "m", "message");

  if (isAbort) {
    if (state.conflict?.operation !== "merge") {
      return fail(state, "fatal: There is no merge to abort (MERGE_HEAD missing).");
    }
    return abortToHead(state, "merge");
  }

  if (isContinue) {
    if (state.conflict?.operation !== "merge") {
      return fail(state, "fatal: There is no merge in progress.");
    }
    const unresolved = checkConflictsResolved(state);
    if (unresolved) {
      return fail(state, unresolved);
    }
    const headCommit = getHeadCommit(state);
    const conflict = state.conflict;
    const message = customMessage ?? `Merge branch '${conflict.sourceRef}'`;
    const parents = headCommit
      ? [headCommit, conflict.sourceCommit]
      : [conflict.sourceCommit];
    const { commit, nextSeq } = makeCommit(state, {
      message,
      parents,
      tree: state.stagingIndex,
    });
    const refs = updateHead(state, commit.hash);
    const nextState: GitRepoState = {
      ...state,
      commits: { ...state.commits, [commit.hash]: commit },
      refs,
      worktrees: syncMainWorktree(state, refs),
      workingDir: { ...state.stagingIndex },
      reflog: appendReflog(
        state,
        commit.hash,
        "commit (merge)",
        message,
      ),
      nextSeq,
      ...withConflict(null),
      meta: withUpdatedMeta(state, {
        lastMergeType: "three-way",
        mergedBranches: addUnique(state.meta.mergedBranches, conflict.sourceRef),
      }),
    };
    return ok(nextState, `Merge made by the 'ort' strategy.\n[${commit.shortHash}] ${message}`);
  }

  if (state.conflict) {
    return fail(
      state,
      "error: Merging is not possible because you have unmerged files.",
    );
  }

  const targetRef = positionals[0];
  if (!targetRef) {
    return fail(state, "fatal: No branch or commit specified to merge.");
  }

  const targetHash = resolveRef(state, targetRef);
  if (!targetHash) {
    return fail(state, `merge: ${targetRef} - not something we can merge`);
  }

  const targetCommit = state.commits[targetHash];
  const targetTree = targetCommit.tree;
  const headCommit = getHeadCommit(state);

  if (!headCommit) {
    const refs = updateHead(state, targetHash);
    const nextState: GitRepoState = {
      ...state,
      refs,
      worktrees: syncMainWorktree(state, refs),
      workingDir: copyUntracked(state, targetTree),
      stagingIndex: { ...targetTree },
      reflog: appendReflog(
        state,
        targetHash,
        "merge",
        `${targetRef}: Fast-forward`,
      ),
      meta: withUpdatedMeta(state, {
        lastMergeType: "fast-forward",
        mergedBranches: addUnique(state.meta.mergedBranches, targetRef),
      }),
    };
    return ok(nextState, `Updating 0000000..${targetCommit.shortHash}\nFast-forward`);
  }

  if (headCommit === targetHash || isAncestor(state, targetHash, headCommit)) {
    return ok(state, "Already up to date.");
  }

  const canFastForward = isAncestor(state, headCommit, targetHash);
  if (canFastForward && !noFf) {
    const refs = updateHead(state, targetHash);
    const nextState: GitRepoState = {
      ...state,
      refs,
      worktrees: syncMainWorktree(state, refs),
      workingDir: copyUntracked(state, targetTree),
      stagingIndex: { ...targetTree },
      reflog: appendReflog(
        state,
        targetHash,
        "merge",
        `${targetRef}: Fast-forward`,
      ),
      meta: withUpdatedMeta(state, {
        lastMergeType: "fast-forward",
        mergedBranches: addUnique(state.meta.mergedBranches, targetRef),
      }),
    };
    return ok(
      nextState,
      `Updating ${shortHash(headCommit)}..${targetCommit.shortHash}\nFast-forward`,
    );
  }

  if (!canFastForward && ffOnly) {
    return fail(state, "fatal: Not possible to fast-forward, aborting.");
  }

  const baseHash = findMergeBase(state, headCommit, targetHash);
  const baseTree = baseHash ? (state.commits[baseHash]?.tree ?? {}) : {};
  const oursTree = state.commits[headCommit]?.tree ?? {};
  const { mergedTree, conflictFiles, conflictKinds } = threeWayMergeTrees(
    baseTree,
    oursTree,
    targetTree,
    targetRef,
    "HEAD",
  );

  if (conflictFiles.length > 0) {
    const nextState: GitRepoState = {
      ...state,
      workingDir: copyUntracked(state, mergedTree),
      stagingIndex: buildCleanIndex(mergedTree, conflictFiles),
      ...withConflict({
        operation: "merge",
        sourceRef: targetRef,
        targetBranch: getHeadBranch(state),
        sourceCommit: targetHash,
        baseCommit: baseHash,
        files: conflictFiles,
        conflictKinds,
      }),
    };
    return {
      ok: false,
      stdout: formatConflictOutput(conflictFiles, conflictKinds),
      stderr: "",
      nextState,
    };
  }

  const mergeType = canFastForward && noFf ? "no-ff" : "three-way";
  const message = customMessage ?? `Merge branch '${targetRef}'`;
  const { commit, nextSeq } = makeCommit(state, {
    message,
    parents: [headCommit, targetHash],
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
    reflog: appendReflog(
      state,
      commit.hash,
      "merge",
      `${targetRef}: Merge made by the 'ort' strategy.`,
    ),
    nextSeq,
    meta: withUpdatedMeta(state, {
      lastMergeType: mergeType,
      mergedBranches: addUnique(state.meta.mergedBranches, targetRef),
    }),
  };
  return ok(
    nextState,
    `Merge made by the 'ort' strategy.\n[${commit.shortHash}] ${message}`,
  );
}
