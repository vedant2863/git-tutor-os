import type {
  CommitHash,
  GitCommandResult,
  GitRepoState,
  ResetMode,
} from "../../types.ts";
import { threeWayMergeTrees } from "../diff.ts";
import { getStringFlag, hasFlag, parseArgs } from "../parser.ts";
import {
  findMergeBase,
  getHeadBranch,
  getHeadCommit,
  isAncestor,
  listCommitsBetween,
  resolveRef,
  syncMainWorktree,
  updateHead,
} from "../refs.ts";
import {
  appendReflog,
  computeFileStatus,
  fail,
  getHeadTree,
  makeCommit,
  nextTimestamp,
  ok,
  requireInitialized,
  shortHash,
  withConflict,
  withUpdatedMeta,
} from "../state.ts";
import type { ParsedCommand } from "../../types.ts";

const MESSAGE_VALUE_FLAGS = new Set(["m", "message"]);
const REBASE_VALUE_FLAGS = new Set(["onto", "m", "message"]);

function copyUntracked(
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

function buildCleanIndex(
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

function addUnique(list: readonly string[], value: string): readonly string[] {
  return list.includes(value) ? list : [...list, value];
}

function checkConflictsResolved(state: GitRepoState): string | null {
  if (state.conflictFiles.length > 0) {
    const first = state.conflictFiles[0];
    return `error: Committing is not possible because you have unmerged files.\nhint: Fix them up in the work tree, and then use 'git add ${first}'`;
  }
  return null;
}

function formatConflictOutput(conflictFiles: readonly string[]): string {
  const lines = conflictFiles.map(
    (file) => `CONFLICT (content): Merge conflict in ${file}`,
  );
  lines.push("Automatic merge failed; fix conflicts and then commit the result.");
  return lines.join("\n");
}

function abortToHead(state: GitRepoState, label: string): GitCommandResult {
  const headTree = getHeadTree(state);
  const nextState: GitRepoState = {
    ...state,
    workingDir: copyUntracked(state, headTree),
    stagingIndex: { ...headTree },
    ...withConflict(null),
  };
  return ok(nextState, `Aborted ${label}.`);
}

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
  const { mergedTree, conflictFiles } = threeWayMergeTrees(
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
      }),
    };
    return {
      ok: false,
      stdout: formatConflictOutput(conflictFiles),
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

function finalizeRebase(
  state: GitRepoState,
  tipHash: CommitHash,
  originalBranch: string | null,
  squashedDelta = 0,
): GitCommandResult {
  const tipTree = state.commits[tipHash]?.tree ?? {};
  const refs = originalBranch
    ? updateHead(state, tipHash, { branch: originalBranch })
    : updateHead(state, tipHash, { detached: true });
  const label = originalBranch ? `refs/heads/${originalBranch}` : "detached HEAD";
  const nextState: GitRepoState = {
    ...state,
    refs,
    worktrees: syncMainWorktree(state, refs),
    workingDir: copyUntracked(state, tipTree),
    stagingIndex: { ...tipTree },
    reflog: appendReflog(
      state,
      tipHash,
      "rebase (finish)",
      `returning to ${label}`,
    ),
    ...withConflict(null),
    meta: withUpdatedMeta(state, {
      rebasedBranches: originalBranch
        ? addUnique(state.meta.rebasedBranches, originalBranch)
        : state.meta.rebasedBranches,
      squashedCommits: state.meta.squashedCommits + squashedDelta,
    }),
  };
  return ok(nextState, `Successfully rebased and updated ${label}.`);
}

function replayRebaseQueue(
  state: GitRepoState,
  queue: readonly CommitHash[],
  ontoCommit: CommitHash | null,
  originalHead: CommitHash | null,
  originalBranch: string | null,
): GitCommandResult {
  let current = state;
  let currentTip = ontoCommit;

  for (let i = 0; i < queue.length; i += 1) {
    const srcHash = queue[i];
    const src = current.commits[srcHash];
    if (!src) continue;

    const srcParentTree = src.parents[0]
      ? (current.commits[src.parents[0]]?.tree ?? {})
      : {};
    const oursTree = currentTip
      ? (current.commits[currentTip]?.tree ?? {})
      : {};

    const { mergedTree, conflictFiles } = threeWayMergeTrees(
      srcParentTree,
      oursTree,
      src.tree,
      `${src.shortHash} (${src.message})`,
      "HEAD",
    );

    if (conflictFiles.length > 0) {
      const refs = currentTip
        ? updateHead(current, currentTip, { detached: true })
        : current.refs;
      const nextState: GitRepoState = {
        ...current,
        refs,
        worktrees: syncMainWorktree(current, refs),
        workingDir: copyUntracked(current, mergedTree),
        stagingIndex: buildCleanIndex(mergedTree, conflictFiles),
        ...withConflict({
          operation: "rebase",
          sourceRef: src.shortHash,
          targetBranch: originalBranch,
          sourceCommit: srcHash,
          baseCommit: src.parents[0] ?? null,
          files: conflictFiles,
          ontoCommit: currentTip ?? undefined,
          remainingCommits: queue.slice(i + 1),
          originalHead,
          originalBranch,
        }),
      };
      return {
        ok: false,
        stdout: [
          `Auto-merging ${conflictFiles.join(", ")}`,
          ...conflictFiles.map(
            (file) => `CONFLICT (content): Merge conflict in ${file}`,
          ),
          `error: could not apply ${src.shortHash}... ${src.message}`,
          "hint: Resolve all conflicts manually, mark them as resolved with 'git add <file>', then run 'git rebase --continue'.",
          "hint: To abort and get back to the state before 'git rebase', run 'git rebase --abort'.",
        ].join("\n"),
        stderr: "",
        nextState,
      };
    }

    const parents = currentTip ? [currentTip] : [];
    const { commit, nextSeq } = makeCommit(current, {
      message: src.message,
      parents,
      tree: mergedTree,
      author: src.author,
      isBad: src.isBad,
    });
    currentTip = commit.hash;
    const refs = updateHead(current, commit.hash, { detached: true });
    current = {
      ...current,
      commits: { ...current.commits, [commit.hash]: commit },
      refs,
      worktrees: syncMainWorktree(current, refs),
      workingDir: copyUntracked(current, mergedTree),
      stagingIndex: { ...mergedTree },
      reflog: appendReflog(
        current,
        commit.hash,
        "rebase (pick)",
        src.message,
      ),
      nextSeq,
    };
  }

  if (!currentTip) {
    return fail(state, "fatal: rebase produced no commits.");
  }
  return finalizeRebase(current, currentTip, originalBranch);
}

export function cmdRebase(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { positionals, flags } = parseArgs(parsed.args, REBASE_VALUE_FLAGS);
  const isAbort = hasFlag(flags, "abort");
  const isContinue = hasFlag(flags, "continue");
  const isInteractive = hasFlag(flags, "i", "interactive");
  const isSquash = hasFlag(flags, "squash");
  const customMessage = getStringFlag(flags, "m", "message");

  if (isAbort) {
    if (state.conflict?.operation !== "rebase") {
      return fail(state, "fatal: No rebase in progress?");
    }
    const conflict = state.conflict;
    const origHead = conflict.originalHead ?? null;
    const origBranch = conflict.originalBranch ?? null;
    const restoredTree = origHead
      ? (state.commits[origHead]?.tree ?? {})
      : {};
    const refs = origHead
      ? origBranch
        ? updateHead(state, origHead, { branch: origBranch })
        : updateHead(state, origHead, { detached: true })
      : state.refs;
    const nextState: GitRepoState = {
      ...state,
      refs,
      worktrees: syncMainWorktree(state, refs),
      workingDir: copyUntracked(state, restoredTree),
      stagingIndex: { ...restoredTree },
      reflog: origHead
        ? appendReflog(
            state,
            origHead,
            "rebase (abort)",
            `returning to ${origBranch ? `refs/heads/${origBranch}` : "HEAD"}`,
          )
        : state.reflog,
      ...withConflict(null),
    };
    return ok(nextState, "Rebase aborted.");
  }

  if (isContinue) {
    if (state.conflict?.operation !== "rebase") {
      return fail(state, "fatal: No rebase in progress?");
    }
    const unresolved = checkConflictsResolved(state);
    if (unresolved) {
      return fail(state, unresolved);
    }
    const conflict = state.conflict;
    const src = state.commits[conflict.sourceCommit];
    const currentTip = conflict.ontoCommit ?? getHeadCommit(state);
    const parents = currentTip ? [currentTip] : [];
    const message = customMessage ?? src?.message ?? "Rebased commit";
    const { commit, nextSeq } = makeCommit(state, {
      message,
      parents,
      tree: state.stagingIndex,
      author: src?.author,
      isBad: src?.isBad,
    });
    const refs = updateHead(state, commit.hash, { detached: true });
    const continued: GitRepoState = {
      ...state,
      commits: { ...state.commits, [commit.hash]: commit },
      refs,
      worktrees: syncMainWorktree(state, refs),
      workingDir: copyUntracked(state, state.stagingIndex),
      reflog: appendReflog(state, commit.hash, "rebase (continue)", message),
      nextSeq,
      ...withConflict(null),
    };
    const remaining = conflict.remainingCommits ?? [];
    if (remaining.length === 0) {
      return finalizeRebase(
        continued,
        commit.hash,
        conflict.originalBranch ?? null,
      );
    }
    return replayRebaseQueue(
      continued,
      remaining,
      commit.hash,
      conflict.originalHead ?? null,
      conflict.originalBranch ?? null,
    );
  }

  if (state.conflict) {
    return fail(
      state,
      "error: cannot rebase: You have unmerged files.\nhint: Use 'git rebase --continue' or 'git rebase --abort'.",
    );
  }

  const status = computeFileStatus(state);
  if (status.staged.length > 0 || status.unstaged.length > 0) {
    return fail(
      state,
      "error: cannot rebase: You have unstaged or uncommitted changes.\nerror: Please commit or stash them.",
    );
  }

  const upstreamRef = positionals[0];
  if (!upstreamRef) {
    return fail(state, "fatal: No upstream branch or commit specified for rebase.");
  }

  const upstreamHash = resolveRef(state, upstreamRef);
  if (!upstreamHash) {
    return fail(state, `fatal: invalid upstream '${upstreamRef}'`);
  }

  const ontoRef = getStringFlag(flags, "onto");
  const ontoHash = ontoRef ? resolveRef(state, ontoRef) : upstreamHash;
  if (!ontoHash) {
    return fail(state, `fatal: invalid --onto target '${ontoRef}'`);
  }

  const headCommit = getHeadCommit(state);
  if (!headCommit) {
    return fail(state, "fatal: no commits to rebase.");
  }

  const originalBranch = getHeadBranch(state);

  if (!ontoRef && !isInteractive && !isSquash) {
    if (headCommit === upstreamHash || isAncestor(state, upstreamHash, headCommit)) {
      return ok(
        state,
        `Current branch ${originalBranch ?? "HEAD"} is up to date.`,
      );
    }
    if (isAncestor(state, headCommit, upstreamHash)) {
      const targetTree = state.commits[upstreamHash].tree;
      const refs = updateHead(state, upstreamHash);
      const nextState: GitRepoState = {
        ...state,
        refs,
        worktrees: syncMainWorktree(state, refs),
        workingDir: copyUntracked(state, targetTree),
        stagingIndex: { ...targetTree },
        reflog: appendReflog(
          state,
          upstreamHash,
          "rebase (fast-forward)",
          `fast-forwarded to ${upstreamRef}`,
        ),
        meta: withUpdatedMeta(state, {
          rebasedBranches: originalBranch
            ? addUnique(state.meta.rebasedBranches, originalBranch)
            : state.meta.rebasedBranches,
        }),
      };
      return ok(
        nextState,
        `Fast-forwarded ${originalBranch ?? "HEAD"} to ${upstreamRef}.`,
      );
    }
  }

  const baseHash = findMergeBase(state, headCommit, upstreamHash);
  const toReplay = listCommitsBetween(state, baseHash, headCommit);
  if (toReplay.length === 0) {
    return ok(
      state,
      `Current branch ${originalBranch ?? "HEAD"} is up to date.`,
    );
  }

  if (isInteractive || isSquash) {
    const baseTree = baseHash ? (state.commits[baseHash]?.tree ?? {}) : {};
    const ontoTree = state.commits[ontoHash]?.tree ?? {};
    const headTree = state.commits[headCommit]?.tree ?? {};
    const { mergedTree, conflictFiles } = threeWayMergeTrees(
      baseTree,
      ontoTree,
      headTree,
      originalBranch ?? shortHash(headCommit),
      upstreamRef,
    );

    if (conflictFiles.length > 0) {
      const refs = updateHead(state, ontoHash, { detached: true });
      const nextState: GitRepoState = {
        ...state,
        refs,
        worktrees: syncMainWorktree(state, refs),
        workingDir: copyUntracked(state, mergedTree),
        stagingIndex: buildCleanIndex(mergedTree, conflictFiles),
        ...withConflict({
          operation: "rebase",
          sourceRef: originalBranch ?? shortHash(headCommit),
          targetBranch: originalBranch,
          sourceCommit: headCommit,
          baseCommit: baseHash,
          files: conflictFiles,
          ontoCommit: ontoHash,
          remainingCommits: [],
          originalHead: headCommit,
          originalBranch,
          squash: true,
        }),
      };
      return {
        ok: false,
        stdout: formatConflictOutput(conflictFiles),
        stderr: "",
        nextState,
      };
    }

    const message =
      customMessage ??
      (toReplay.length === 1
        ? toReplay[0].message
        : `${toReplay[0].message} (squashed ${toReplay.length} commits)`);
    const { commit, nextSeq } = makeCommit(state, {
      message,
      parents: [ontoHash],
      tree: mergedTree,
    });
    const squashedDelta = Math.max(0, toReplay.length - 1);
    const updated: GitRepoState = {
      ...state,
      commits: { ...state.commits, [commit.hash]: commit },
      nextSeq,
    };
    const result = finalizeRebase(
      updated,
      commit.hash,
      originalBranch,
      squashedDelta,
    );
    const note =
      toReplay.length > 1
        ? `Interactive rebase: squashed ${toReplay.length} commits into [${commit.shortHash}] ${message}.\n`
        : "";
    return ok(result.nextState, `${note}${result.stdout}`);
  }

  return replayRebaseQueue(
    state,
    toReplay.map((commit) => commit.hash),
    ontoHash,
    headCommit,
    originalBranch,
  );
}

export function cmdCherryPick(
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
    if (state.conflict?.operation !== "cherry-pick") {
      return fail(state, "fatal: no cherry-pick or revert in progress");
    }
    return abortToHead(state, "cherry-pick");
  }

  if (isContinue) {
    if (state.conflict?.operation !== "cherry-pick") {
      return fail(state, "fatal: no cherry-pick in progress");
    }
    const unresolved = checkConflictsResolved(state);
    if (unresolved) return fail(state, unresolved);
    const conflict = state.conflict;
    const src = state.commits[conflict.sourceCommit];
    const headCommit = getHeadCommit(state);
    const message =
      getStringFlag(flags, "m", "message") ?? src?.message ?? "Cherry-picked commit";
    const { commit, nextSeq } = makeCommit(state, {
      message,
      parents: headCommit ? [headCommit] : [],
      tree: state.stagingIndex,
      author: src?.author,
      isBad: src?.isBad,
    });
    const refs = updateHead(state, commit.hash);
    const nextState: GitRepoState = {
      ...state,
      commits: { ...state.commits, [commit.hash]: commit },
      refs,
      worktrees: syncMainWorktree(state, refs),
      workingDir: copyUntracked(state, state.stagingIndex),
      reflog: appendReflog(state, commit.hash, "cherry-pick", message),
      nextSeq,
      ...withConflict(null),
      meta: withUpdatedMeta(state, {
        cherryPickedCommits: addUnique(
          state.meta.cherryPickedCommits,
          conflict.sourceCommit,
        ),
      }),
    };
    return ok(nextState, `[${commit.shortHash}] ${message}`);
  }

  if (state.conflict) {
    return fail(
      state,
      "error: Cherry-picking is not possible because you have unmerged files.",
    );
  }

  const targetRef = positionals[0];
  if (!targetRef) {
    return fail(state, "usage: git cherry-pick <commit>");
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

  const { mergedTree, conflictFiles } = threeWayMergeTrees(
    parentTree,
    oursTree,
    target.tree,
    `${target.shortHash} (${target.message})`,
    "HEAD",
  );

  if (conflictFiles.length > 0) {
    const nextState: GitRepoState = {
      ...state,
      workingDir: copyUntracked(state, mergedTree),
      stagingIndex: buildCleanIndex(mergedTree, conflictFiles),
      ...withConflict({
        operation: "cherry-pick",
        sourceRef: targetRef,
        targetBranch: getHeadBranch(state),
        sourceCommit: targetHash,
        baseCommit: target.parents[0] ?? null,
        files: conflictFiles,
      }),
    };
    return {
      ok: false,
      stdout: [
        ...conflictFiles.map(
          (file) => `CONFLICT (content): Merge conflict in ${file}`,
        ),
        `error: could not apply ${target.shortHash}... ${target.message}`,
        "hint: After resolving the conflicts, mark them with 'git add <file>' and run 'git cherry-pick --continue'.",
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
        cherryPickedCommits: addUnique(
          state.meta.cherryPickedCommits,
          targetHash,
        ),
      }),
    };
    return ok(nextState, `Applied changes from ${target.shortHash} to working tree and index.`);
  }

  const message = getStringFlag(flags, "m", "message") ?? target.message;
  const { commit, nextSeq } = makeCommit(state, {
    message,
    parents: headCommit ? [headCommit] : [],
    tree: mergedTree,
    author: target.author,
    isBad: target.isBad,
  });
  const refs = updateHead(state, commit.hash);
  const nextState: GitRepoState = {
    ...state,
    commits: { ...state.commits, [commit.hash]: commit },
    refs,
    worktrees: syncMainWorktree(state, refs),
    workingDir: copyUntracked(state, mergedTree),
    stagingIndex: { ...mergedTree },
    reflog: appendReflog(state, commit.hash, "cherry-pick", message),
    nextSeq,
    meta: withUpdatedMeta(state, {
      cherryPickedCommits: addUnique(state.meta.cherryPickedCommits, targetHash),
    }),
  };
  return ok(nextState, `[${commit.shortHash}] ${message}`);
}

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
  const { mergedTree, conflictFiles } = threeWayMergeTrees(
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
      }),
    };
    return {
      ok: false,
      stdout: [
        ...conflictFiles.map(
          (file) => `CONFLICT (content): Merge conflict in ${file}`,
        ),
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
    return ok(nextState, `Reverted changes from ${target.shortHash} in working tree and index.`);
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

export function cmdReset(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { positionals, flags } = parseArgs(parsed.args, new Set());
  const isSoft = hasFlag(flags, "soft");
  const isHard = hasFlag(flags, "hard");
  const isMixed = hasFlag(flags, "mixed");
  const modeCount = Number(isSoft) + Number(isHard) + Number(isMixed);
  if (modeCount > 1) {
    return fail(
      state,
      "fatal: --soft, --mixed, and --hard are mutually exclusive.",
    );
  }
  const mode: ResetMode = isSoft ? "soft" : isHard ? "hard" : "mixed";

  // Handle unstaging specific files: `git reset [HEAD] <path>...`
  if (!isSoft && !isHard && !isMixed && positionals.length > 0) {
    const first = positionals[0];
    const headTree = getHeadTree(state);
    const maybeRef = resolveRef(state, first);
    const isFileUnstage =
      (first === "HEAD" && positionals.length > 1) ||
      (!maybeRef &&
        (Object.hasOwn(state.stagingIndex, first) ||
          Object.hasOwn(headTree, first)));

    if (isFileUnstage) {
      const files = first === "HEAD" ? positionals.slice(1) : positionals;
      const nextIndex: Record<string, string> = { ...state.stagingIndex };
      const unstaged: string[] = [];
      for (const file of files) {
        if (Object.hasOwn(headTree, file)) {
          nextIndex[file] = headTree[file];
        } else {
          delete nextIndex[file];
        }
        unstaged.push(file);
      }
      return ok(
        { ...state, stagingIndex: nextIndex },
        unstaged.length > 0
          ? `Unstaged changes after reset:\n${unstaged.map((f) => `M\t${f}`).join("\n")}`
          : "",
      );
    }
  }

  const targetRef = positionals[0] ?? "HEAD";
  const targetHash = resolveRef(state, targetRef);
  if (!targetHash) {
    return fail(
      state,
      `fatal: ambiguous argument '${targetRef}': unknown revision or path not in the working tree.`,
    );
  }

  const targetCommit = state.commits[targetHash];
  const targetTree = targetCommit.tree;
  const prevHead = getHeadCommit(state);

  // Preserve previous HEAD in reflog if not yet recorded so lost commits remain recoverable.
  let nextReflog = state.reflog;
  if (
    prevHead &&
    prevHead !== targetHash &&
    !nextReflog.some((entry) => entry.hash === prevHead)
  ) {
    const prevCommit = state.commits[prevHead];
    nextReflog = appendReflog(
      state,
      prevHead,
      "commit",
      prevCommit?.message ?? "previous HEAD",
    );
  }

  const refs = updateHead(state, targetHash);
  const stateWithPrevReflog: GitRepoState = { ...state, reflog: nextReflog };
  const finalReflog = appendReflog(
    stateWithPrevReflog,
    targetHash,
    "reset",
    `moving to ${targetRef}`,
  );

  const nextIndex =
    mode === "soft" ? state.stagingIndex : { ...targetTree };
  const nextWorking =
    mode === "hard" ? { ...targetTree } : state.workingDir;
  const conflictPatch = mode === "soft" ? {} : withConflict(null);

  const nextState: GitRepoState = {
    ...state,
    refs,
    worktrees: syncMainWorktree(state, refs),
    stagingIndex: nextIndex,
    workingDir: nextWorking,
    reflog: finalReflog,
    ...conflictPatch,
    nextSeq: state.nextSeq + 1,
    meta: withUpdatedMeta(state, {
      resetEvents: [
        ...state.meta.resetEvents,
        {
          mode,
          from: prevHead,
          to: targetHash,
          timestamp: nextTimestamp(state),
        },
      ],
    }),
  };

  if (mode === "hard") {
    return ok(
      nextState,
      `HEAD is now at ${targetCommit.shortHash} ${targetCommit.message}`,
    );
  }
  if (mode === "soft") {
    return ok(nextState, "");
  }
  const status = computeFileStatus(nextState);
  const lines = status.unstaged.map((file) => `M\t${file}`);
  return ok(
    nextState,
    lines.length > 0 ? `Unstaged changes after reset:\n${lines.join("\n")}` : "",
  );
}
