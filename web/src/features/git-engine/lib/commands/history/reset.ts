import type {
  GitCommandResult,
  GitRepoState,
  ParsedCommand,
  ResetMode,
} from "../../../types.ts";
import { hasFlag, parseArgs } from "../../parser.ts";
import {
  getHeadCommit,
  resolveRef,
  syncMainWorktree,
  updateHead,
} from "../../refs.ts";
import {
  appendReflog,
  computeFileStatus,
  fail,
  getHeadTree,
  nextTimestamp,
  ok,
  requireInitialized,
  withConflict,
  withUpdatedMeta,
} from "../../state.ts";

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
