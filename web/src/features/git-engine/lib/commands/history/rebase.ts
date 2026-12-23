import type {
  CommitHash,
  GitCommandResult,
  GitRepoState,
  ParsedCommand,
  RebaseTodoItem,
} from "../../../types.ts";
import { threeWayMergeTrees } from "../../diff.ts";
import { getStringFlag, hasFlag, parseArgs } from "../../parser.ts";
import {
  findMergeBase,
  getHeadBranch,
  getHeadCommit,
  isAncestor,
  listCommitsBetween,
  resolveRef,
  syncMainWorktree,
  updateHead,
} from "../../refs.ts";
import {
  appendReflog,
  computeFileStatus,
  fail,
  makeCommit,
  ok,
  requireInitialized,
  shortHash,
  withConflict,
  withUpdatedMeta,
} from "../../state.ts";
import {
  addUnique,
  buildCleanIndex,
  checkConflictsResolved,
  copyUntracked,
  formatConflictLines,
  formatConflictOutput,
  REBASE_VALUE_FLAGS,
} from "./shared.ts";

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
  const label = originalBranch
    ? `refs/heads/${originalBranch}`
    : "detached HEAD";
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

    const { mergedTree, conflictFiles, conflictKinds } = threeWayMergeTrees(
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
          conflictKinds,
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
          ...formatConflictLines(conflictFiles, conflictKinds),
          `error: could not apply ${src.shortHash}... ${src.message}`,
          "hint: Resolve all conflicts manually, mark them as resolved with 'git add <file>', then run 'git rebase --continue'.",
          "hint: To skip this commit, run 'git rebase --skip'.",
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

function replayTodoQueue(
  state: GitRepoState,
  todo: readonly RebaseTodoItem[],
  ontoCommit: CommitHash | null,
  originalHead: CommitHash | null,
  originalBranch: string | null,
  squashedDelta = 0,
): GitCommandResult {
  let current = state;
  let currentTip = ontoCommit;
  let squashed = squashedDelta;

  for (let i = 0; i < todo.length; i += 1) {
    const item = todo[i];
    if (item.action === "drop") {
      continue;
    }

    const src = current.commits[item.commitHash];
    if (!src) continue;

    const srcParentTree = src.parents[0]
      ? (current.commits[src.parents[0]]?.tree ?? {})
      : {};
    const oursTree = currentTip
      ? (current.commits[currentTip]?.tree ?? {})
      : {};

    const { mergedTree, conflictFiles, conflictKinds } = threeWayMergeTrees(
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
          sourceCommit: item.commitHash,
          baseCommit: src.parents[0] ?? null,
          files: conflictFiles,
          conflictKinds,
          ontoCommit: currentTip ?? undefined,
          remainingCommits: todo.slice(i + 1).map((t) => t.commitHash),
          rebaseTodo: todo.slice(i + 1),
          originalHead,
          originalBranch,
        }),
      };
      return {
        ok: false,
        stdout: [
          `Auto-merging ${conflictFiles.join(", ")}`,
          ...formatConflictLines(conflictFiles, conflictKinds),
          `error: could not apply ${src.shortHash}... ${src.message}`,
          "hint: Resolve conflicts, stage with 'git add', then 'git rebase --continue' (or '--skip' / '--abort').",
        ].join("\n"),
        stderr: "",
        nextState,
      };
    }

    if ((item.action === "squash" || item.action === "fixup") && currentTip) {
      const prevCommit = current.commits[currentTip];
      const prevParents = prevCommit ? prevCommit.parents : [];
      const message =
        item.action === "fixup"
          ? (prevCommit?.message ?? src.message)
          : (item.message ??
            `${prevCommit?.message ?? ""}\n\n${src.message}`.trim());
      const { commit, nextSeq } = makeCommit(current, {
        message,
        parents: prevParents,
        tree: mergedTree,
        author: prevCommit?.author ?? src.author,
        isBad: prevCommit?.isBad || src.isBad,
      });
      currentTip = commit.hash;
      squashed += 1;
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
          `rebase (${item.action})`,
          message,
        ),
        nextSeq,
      };
      continue;
    }

    const message =
      item.action === "reword" && item.message ? item.message : src.message;
    const parents = currentTip ? [currentTip] : [];
    const { commit, nextSeq } = makeCommit(current, {
      message,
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
        `rebase (${item.action})`,
        message,
      ),
      nextSeq,
    };

    if (item.action === "edit") {
      const pausedState: GitRepoState = {
        ...current,
        ...withConflict({
          operation: "rebase",
          sourceRef: src.shortHash,
          targetBranch: originalBranch,
          sourceCommit: commit.hash,
          baseCommit: parents[0] ?? null,
          files: [],
          ontoCommit: commit.hash,
          remainingCommits: todo.slice(i + 1).map((t) => t.commitHash),
          rebaseTodo: todo.slice(i + 1),
          pausedForEdit: true,
          originalHead,
          originalBranch,
        }),
      };
      return ok(
        pausedState,
        `Stopped at ${commit.shortHash}... ${message}\nYou can amend the commit now with 'git commit --amend', and once satisfied run 'git rebase --continue'.`,
      );
    }
  }

  if (!currentTip) {
    return fail(state, "fatal: rebase produced no commits.");
  }
  return finalizeRebase(current, currentTip, originalBranch, squashed);
}

/**
 * Pure programmatic entry for interactive rebase todo execution
 * (supports pick, reword, edit, squash, fixup, drop, and reordering).
 */
export function applyRebaseTodo(
  state: GitRepoState,
  upstreamRef: string,
  todo: readonly RebaseTodoItem[],
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const ontoHash = resolveRef(state, upstreamRef);
  if (!ontoHash) {
    return fail(state, `fatal: invalid upstream '${upstreamRef}'`);
  }
  const headCommit = getHeadCommit(state);
  if (!headCommit) {
    return fail(state, "fatal: no commits to rebase.");
  }
  return replayTodoQueue(
    state,
    todo,
    ontoHash,
    headCommit,
    getHeadBranch(state),
  );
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
  const isSkip = hasFlag(flags, "skip");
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

  if (isSkip) {
    if (state.conflict?.operation !== "rebase") {
      return fail(state, "fatal: No rebase in progress?");
    }
    const conflict = state.conflict;
    const tipHash = conflict.ontoCommit ?? getHeadCommit(state);
    const tipTree = tipHash ? (state.commits[tipHash]?.tree ?? {}) : {};
    const refs = tipHash
      ? updateHead(state, tipHash, { detached: true })
      : state.refs;
    const cleared: GitRepoState = {
      ...state,
      refs,
      worktrees: syncMainWorktree(state, refs),
      workingDir: copyUntracked(state, tipTree),
      stagingIndex: { ...tipTree },
      reflog: tipHash
        ? appendReflog(
            state,
            tipHash,
            "rebase (skip)",
            `skipped ${conflict.sourceRef}`,
          )
        : state.reflog,
      ...withConflict(null),
    };

    const remainingTodo = conflict.rebaseTodo;
    if (remainingTodo && remainingTodo.length > 0) {
      return replayTodoQueue(
        cleared,
        remainingTodo,
        tipHash,
        conflict.originalHead ?? null,
        conflict.originalBranch ?? null,
      );
    }

    const remaining = conflict.remainingCommits ?? [];
    if (remaining.length === 0) {
      if (!tipHash) {
        return fail(state, "fatal: rebase produced no commits.");
      }
      return finalizeRebase(cleared, tipHash, conflict.originalBranch ?? null);
    }
    return replayRebaseQueue(
      cleared,
      remaining,
      tipHash,
      conflict.originalHead ?? null,
      conflict.originalBranch ?? null,
    );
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

    // Resuming after an interactive `edit` pause: commit already exists at HEAD (possibly amended).
    if (conflict.pausedForEdit) {
      const currentTip = getHeadCommit(state);
      const cleared: GitRepoState = { ...state, ...withConflict(null) };
      const remainingTodo = conflict.rebaseTodo ?? [];
      if (remainingTodo.length > 0) {
        return replayTodoQueue(
          cleared,
          remainingTodo,
          currentTip,
          conflict.originalHead ?? null,
          conflict.originalBranch ?? null,
        );
      }
      if (!currentTip) {
        return fail(state, "fatal: rebase produced no commits.");
      }
      return finalizeRebase(cleared, currentTip, conflict.originalBranch ?? null);
    }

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
    const remainingTodo = conflict.rebaseTodo;
    if (remainingTodo && remainingTodo.length > 0) {
      return replayTodoQueue(
        continued,
        remainingTodo,
        commit.hash,
        conflict.originalHead ?? null,
        conflict.originalBranch ?? null,
      );
    }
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
      "error: cannot rebase: You have unmerged files.\nhint: Use 'git rebase --continue', '--skip', or '--abort'.",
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
    const { mergedTree, conflictFiles, conflictKinds } = threeWayMergeTrees(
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
          conflictKinds,
          ontoCommit: ontoHash,
          remainingCommits: [],
          originalHead: headCommit,
          originalBranch,
          squash: true,
        }),
      };
      return {
        ok: false,
        stdout: formatConflictOutput(conflictFiles, conflictKinds),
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
