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
      getStringFlag(flags, "m", "message") ??
      src?.message ??
      "Cherry-picked commit";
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

  const { mergedTree, conflictFiles, conflictKinds } = threeWayMergeTrees(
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
        conflictKinds,
      }),
    };
    return {
      ok: false,
      stdout: [
        ...formatConflictLines(conflictFiles, conflictKinds),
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
    return ok(
      nextState,
      `Applied changes from ${target.shortHash} to working tree and index.`,
    );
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
