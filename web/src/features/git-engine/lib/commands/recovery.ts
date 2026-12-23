import type {
  GitCommandResult,
  GitRepoState,
  ParsedCommand,
  StashEntry,
} from "../../types.ts";
import { threeWayMergeTrees } from "../diff.ts";
import { getStringFlag, hasFlag, parseArgs } from "../parser.ts";
import { getCurrentBranchLabel, getHeadCommit } from "../refs.ts";
import {
  computeFileStatus,
  fail,
  getHeadTree,
  nextTimestamp,
  ok,
  requireInitialized,
  shortHash,
  withConflict,
} from "../state.ts";

const STASH_VALUE_FLAGS = new Set(["m", "message"]);
const REFLOG_VALUE_FLAGS = new Set(["n", "max-count"]);

function parseStashIndex(ref: string | undefined): number | null {
  if (!ref) return 0;
  const match = /^stash@\{(\d+)\}$/.exec(ref.trim());
  if (match) return Number.parseInt(match[1], 10);
  if (/^\d+$/.test(ref.trim())) return Number.parseInt(ref.trim(), 10);
  return null;
}

function reindexStash(entries: readonly StashEntry[]): readonly StashEntry[] {
  return entries.map((entry, idx) => ({ ...entry, index: idx }));
}

function applyStashEntry(
  state: GitRepoState,
  entry: StashEntry,
  dropAfter: boolean,
): GitCommandResult {
  const baseTree = entry.commitHash
    ? (state.commits[entry.commitHash]?.tree ?? {})
    : {};
  const { mergedTree, conflictFiles } = threeWayMergeTrees(
    baseTree,
    state.workingDir,
    entry.workingDir,
    `stash@{${entry.index}}`,
    "Updated upstream",
  );

  if (conflictFiles.length > 0) {
    const nextState: GitRepoState = {
      ...state,
      workingDir: { ...mergedTree },
      ...withConflict({
        operation: "stash-apply",
        sourceRef: `stash@{${entry.index}}`,
        targetBranch: state.refs.headBranch,
        sourceCommit: entry.commitHash ?? "",
        baseCommit: entry.commitHash,
        files: conflictFiles,
      }),
    };
    return {
      ok: false,
      stdout: conflictFiles
        .map((file) => `CONFLICT (content): Merge conflict in ${file}`)
        .join("\n"),
      stderr: "error: could not apply stash cleanly; resolve conflicts manually.",
      nextState,
    };
  }

  const nextStash = dropAfter
    ? reindexStash(state.stash.filter((item) => item.index !== entry.index))
    : state.stash;

  const nextState: GitRepoState = {
    ...state,
    workingDir: { ...mergedTree },
    stagingIndex: { ...entry.stagingIndex },
    stash: nextStash,
  };

  const dropLine = dropAfter
    ? `\nDropped stash@{${entry.index}} (${entry.message})`
    : "";
  return ok(
    nextState,
    `Applied stash@{${entry.index}} (${entry.message})${dropLine}`,
  );
}

export function cmdStash(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { positionals, flags } = parseArgs(parsed.args, STASH_VALUE_FLAGS);
  const sub = positionals[0] ?? "push";

  if (sub === "list") {
    if (state.stash.length === 0) return ok(state, "");
    const lines = state.stash.map(
      (entry) => `stash@{${entry.index}}: ${entry.message}`,
    );
    return ok(state, lines.join("\n"));
  }

  if (sub === "drop") {
    const idx = parseStashIndex(positionals[1]);
    if (idx === null || idx >= state.stash.length) {
      return fail(
        state,
        `error: ${positionals[1] ?? "stash@{0}"} is not a valid reference`,
      );
    }
    const target = state.stash[idx];
    const nextStash = reindexStash(state.stash.filter((_, i) => i !== idx));
    return ok(
      { ...state, stash: nextStash },
      `Dropped stash@{${idx}} (${target.message})`,
    );
  }

  if (sub === "clear") {
    return ok({ ...state, stash: [] }, "");
  }

  if (sub === "apply" || sub === "pop") {
    if (state.stash.length === 0) {
      return fail(state, "No stash entries found.");
    }
    const idx = parseStashIndex(positionals[1]);
    if (idx === null || idx >= state.stash.length) {
      return fail(
        state,
        `error: ${positionals[1] ?? "stash@{0}"} is not a valid reference`,
      );
    }
    return applyStashEntry(state, state.stash[idx], sub === "pop");
  }

  if (sub !== "push" && sub !== "save") {
    return fail(state, `error: unknown stash subcommand '${sub}'`);
  }

  const includeUntracked = hasFlag(flags, "u", "include-untracked");
  const status = computeFileStatus(state);
  const hasTrackedChanges =
    status.staged.length > 0 || status.unstaged.length > 0;
  const hasUntrackedChanges = status.untracked.length > 0;

  if (!hasTrackedChanges && !(includeUntracked && hasUntrackedChanges)) {
    return ok(state, "No local changes to save");
  }

  const headCommit = getHeadCommit(state);
  const headTree = getHeadTree(state);
  const branch = getCurrentBranchLabel(state);
  const headMsg = headCommit ? (state.commits[headCommit]?.message ?? "") : "";
  const customMessage =
    getStringFlag(flags, "m", "message") ??
    (sub === "save" && positionals.length > 1
      ? positionals.slice(1).join(" ")
      : undefined);
  const message = customMessage
    ? `On ${branch}: ${customMessage}`
    : `WIP on ${branch}: ${headCommit ? shortHash(headCommit) : "0000000"} ${headMsg}`.trim();

  const savedWorking: Record<string, string> = { ...state.workingDir };
  const nextWorking: Record<string, string> = { ...headTree };
  if (!includeUntracked) {
    for (const file of status.untracked) {
      nextWorking[file] = state.workingDir[file];
    }
  }

  const entry: StashEntry = {
    index: 0,
    message,
    branch,
    commitHash: headCommit,
    workingDir: savedWorking,
    stagingIndex: { ...state.stagingIndex },
    timestamp: nextTimestamp(state),
  };

  const nextState: GitRepoState = {
    ...state,
    workingDir: nextWorking,
    stagingIndex: { ...headTree },
    stash: reindexStash([entry, ...state.stash]),
    nextSeq: state.nextSeq + 1,
  };
  return ok(nextState, `Saved working directory and index state ${message}`);
}

export function cmdReflog(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { positionals, flags } = parseArgs(parsed.args, REFLOG_VALUE_FLAGS);
  const sub = positionals[0];
  if (sub && sub !== "show" && sub !== "HEAD") {
    return fail(state, `fatal: unknown reflog subcommand '${sub}'`);
  }

  const maxRaw = getStringFlag(flags, "n", "max-count");
  const maxCount = maxRaw ? Number.parseInt(maxRaw, 10) : state.reflog.length;
  if (Number.isNaN(maxCount) || maxCount < 0) {
    return fail(state, `fatal: invalid count '${maxRaw}'`);
  }

  const entries = state.reflog.slice(0, maxCount);
  const lines = entries.map(
    (entry) =>
      `${entry.shortHash} HEAD@{${entry.index}}: ${entry.action}: ${entry.message}`,
  );
  return ok(state, lines.join("\n"));
}
