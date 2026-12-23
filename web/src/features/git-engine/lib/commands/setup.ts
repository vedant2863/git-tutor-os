import type {
  GitCommandResult,
  GitCommit,
  GitRepoState,
} from "../../types.ts";
import { diffTrees, formatUnifiedDiff } from "../diff.ts";
import { getStringFlag, hasFlag, parseArgs } from "../parser.ts";
import {
  getDecorations,
  isValidRefName,
  resolveRef,
  walkHistory,
} from "../refs.ts";
import {
  computeFileStatus,
  DEFAULT_BRANCH,
  fail,
  getHeadTree,
  normalizePath,
  ok,
  requireInitialized,
} from "../state.ts";

const INIT_VALUE_FLAGS = new Set(["b", "initial-branch"]);
const LOG_VALUE_FLAGS = new Set(["n", "max-count"]);

export function cmdInit(
  state: GitRepoState,
  args: readonly string[],
): GitCommandResult {
  const { flags } = parseArgs(args, INIT_VALUE_FLAGS);
  const requestedBranch = getStringFlag(flags, "b", "initial-branch");
  const defaultBranch = requestedBranch ?? state.config.defaultBranch ?? DEFAULT_BRANCH;

  if (requestedBranch && !isValidRefName(requestedBranch)) {
    return fail(state, `fatal: invalid branch name: '${requestedBranch}'`);
  }

  if (state.initialized) {
    return ok(
      state,
      "Reinitialized existing Git repository in /repo/.git/",
    );
  }

  const nextState: GitRepoState = {
    ...state,
    initialized: true,
    refs: {
      ...state.refs,
      headBranch: defaultBranch,
      headCommit: null,
      detached: false,
      branches: {},
      tags: {},
    },
    worktrees: [
      {
        path: "/repo",
        branch: defaultBranch,
        commitHash: null,
        detached: false,
        isMain: true,
      },
    ],
    config: {
      ...state.config,
      defaultBranch,
    },
  };

  return ok(
    nextState,
    `Initialized empty Git repository in /repo/.git/`,
  );
}

export function cmdConfig(
  state: GitRepoState,
  args: readonly string[],
): GitCommandResult {
  const { positionals, flags } = parseArgs(args, new Set());
  const isGlobal = hasFlag(flags, "global");
  if (!isGlobal) {
    const err = requireInitialized(state);
    if (err) return err;
  }

  if (hasFlag(flags, "l", "list")) {
    const lines = [
      `user.name=${state.config.userName}`,
      `user.email=${state.config.userEmail}`,
      `init.defaultbranch=${state.config.defaultBranch}`,
    ];
    return ok(state, lines.join("\n"));
  }

  const key = positionals[0];
  if (!key) {
    return fail(state, "usage: git config [--global] <key> [<value>]");
  }

  const normalizedKey = key.toLowerCase();
  if (positionals.length === 1) {
    if (normalizedKey === "user.name") return ok(state, state.config.userName);
    if (normalizedKey === "user.email") return ok(state, state.config.userEmail);
    if (normalizedKey === "init.defaultbranch") {
      return ok(state, state.config.defaultBranch);
    }
    return fail(state, `error: key does not contain a value: ${key}`);
  }

  const value = positionals.slice(1).join(" ");
  if (normalizedKey === "user.name") {
    return ok({ ...state, config: { ...state.config, userName: value } }, "");
  }
  if (normalizedKey === "user.email") {
    return ok({ ...state, config: { ...state.config, userEmail: value } }, "");
  }
  if (normalizedKey === "init.defaultbranch") {
    if (!isValidRefName(value)) {
      return fail(state, `fatal: invalid branch name: '${value}'`);
    }
    return ok(
      { ...state, config: { ...state.config, defaultBranch: value } },
      "",
    );
  }

  return fail(state, `error: unsupported config key '${key}'`);
}

function formatShortStatus(state: GitRepoState): string {
  const status = computeFileStatus(state);
  const lines: string[] = [];
  const all = new Set([
    ...status.conflicted,
    ...status.staged,
    ...status.unstaged,
    ...status.untracked,
  ]);

  const stagedAdded = new Set(status.stagedAdded);
  const stagedMod = new Set(status.stagedModified);
  const stagedDel = new Set(status.stagedDeleted);
  const unstagedMod = new Set(status.unstagedModified);
  const unstagedDel = new Set(status.unstagedDeleted);
  const untracked = new Set(status.untracked);
  const conflicted = new Set(status.conflicted);

  for (const file of [...all].sort()) {
    if (conflicted.has(file)) {
      lines.push(`UU ${file}`);
      continue;
    }
    if (untracked.has(file)) {
      lines.push(`?? ${file}`);
      continue;
    }
    const x = stagedAdded.has(file)
      ? "A"
      : stagedMod.has(file)
        ? "M"
        : stagedDel.has(file)
          ? "D"
          : " ";
    const y = unstagedMod.has(file)
      ? "M"
      : unstagedDel.has(file)
        ? "D"
        : " ";
    lines.push(`${x}${y} ${file}`);
  }
  return lines.join("\n");
}

export function cmdStatus(
  state: GitRepoState,
  args: readonly string[],
): GitCommandResult {
  const err = requireInitialized(state);
  if (err) return err;

  const { flags } = parseArgs(args, new Set());
  if (hasFlag(flags, "s", "short")) {
    return ok(state, formatShortStatus(state));
  }

  const lines: string[] = [];
  if (state.refs.detached && state.refs.headCommit) {
    lines.push(`HEAD detached at ${state.refs.headCommit.slice(0, 7)}`);
  } else {
    lines.push(`On branch ${state.refs.headBranch ?? state.config.defaultBranch}`);
  }

  if (state.bisect?.active) {
    lines.push("You are currently bisecting.");
  }

  if (state.conflict) {
    if (state.conflict.operation === "rebase") {
      lines.push("You are currently rebasing.");
    } else if (state.conflict.operation === "merge") {
      lines.push(
        state.conflictFiles.length > 0
          ? "You have unmerged paths."
          : "All conflicts fixed but you are still merging.",
      );
    } else if (state.conflict.operation === "cherry-pick") {
      lines.push(
        state.conflictFiles.length > 0
          ? "You are currently cherry-picking a commit."
          : "All conflicts fixed; run 'git commit' to conclude cherry-pick.",
      );
    } else if (state.conflict.operation === "revert") {
      lines.push(
        state.conflictFiles.length > 0
          ? "You are currently reverting a commit."
          : "All conflicts fixed; run 'git commit' to conclude revert.",
      );
    }
  }

  if (!state.refs.headCommit) {
    lines.push("");
    lines.push("No commits yet");
  }

  const status = computeFileStatus(state);

  if (status.conflicted.length > 0) {
    lines.push("");
    lines.push("Unmerged paths:");
    lines.push('  (fix conflicts and run "git add <file>...")');
    for (const file of status.conflicted) {
      lines.push(`\tboth modified:   ${file}`);
    }
  }

  if (status.staged.length > 0) {
    lines.push("");
    lines.push("Changes to be committed:");
    const added = new Set(status.stagedAdded);
    const deleted = new Set(status.stagedDeleted);
    for (const file of status.staged) {
      const label = added.has(file)
        ? "new file:"
        : deleted.has(file)
          ? "deleted:"
          : "modified:";
      lines.push(`\t${label.padEnd(11)} ${file}`);
    }
  }

  if (status.unstaged.length > 0) {
    lines.push("");
    lines.push("Changes not staged for commit:");
    const deleted = new Set(status.unstagedDeleted);
    for (const file of status.unstaged) {
      const label = deleted.has(file) ? "deleted:" : "modified:";
      lines.push(`\t${label.padEnd(11)} ${file}`);
    }
  }

  if (status.untracked.length > 0) {
    lines.push("");
    lines.push("Untracked files:");
    for (const file of status.untracked) {
      lines.push(`\t${file}`);
    }
  }

  if (
    status.conflicted.length === 0 &&
    status.staged.length === 0 &&
    status.unstaged.length === 0 &&
    status.untracked.length === 0
  ) {
    lines.push("");
    lines.push("nothing to commit, working tree clean");
  }

  return ok(state, lines.join("\n"));
}

function collectStatLines(
  oldTree: Readonly<Record<string, string>>,
  newTree: Readonly<Record<string, string>>,
): string[] {
  const all = new Set([...Object.keys(oldTree), ...Object.keys(newTree)]);
  const changed: string[] = [];
  for (const file of [...all].sort()) {
    if (oldTree[file] !== newTree[file]) {
      const status = !Object.hasOwn(oldTree, file)
        ? "added"
        : !Object.hasOwn(newTree, file)
          ? "deleted"
          : "modified";
      changed.push(` ${file} | ${status}`);
    }
  }
  return changed;
}

function formatCommitEntry(
  state: GitRepoState,
  commit: GitCommit,
  opts: {
    readonly oneline: boolean;
    readonly graph: boolean;
    readonly decorate: boolean;
    readonly stat: boolean;
  },
): string {
  const decorations = getDecorations(state, commit.hash);
  const decText =
    decorations.length > 0 && (opts.decorate || opts.oneline)
      ? ` (${decorations.join(", ")})`
      : "";
  const prefix = opts.graph ? "* " : "";

  if (opts.oneline) {
    return `${prefix}${commit.shortHash}${decText} ${commit.message}`;
  }

  const lines = [
    `${prefix}commit ${commit.hash}${decText}`,
  ];
  if (commit.parents.length > 1) {
    lines.push(
      `Merge: ${commit.parents.map((p) => p.slice(0, 7)).join(" ")}`,
    );
  }
  lines.push(`Author: ${commit.author}`);
  lines.push(`Date:   ${new Date(commit.timestamp).toISOString()}`);
  lines.push("");
  lines.push(`    ${commit.message}`);

  if (opts.stat) {
    const parentTree =
      commit.parents.length > 0
        ? (state.commits[commit.parents[0]]?.tree ?? {})
        : {};
    const statLines = collectStatLines(parentTree, commit.tree);
    if (statLines.length > 0) {
      lines.push("");
      lines.push(...statLines);
    }
  }
  return lines.join("\n");
}

function normalizeLogArgs(args: readonly string[]): string[] {
  const normalized: string[] = [];
  for (const arg of args) {
    if (/^-\d+$/.test(arg)) {
      normalized.push("-n", arg.slice(1));
    } else {
      normalized.push(arg);
    }
  }
  return normalized;
}

function collectAllTips(state: GitRepoState): GitCommit[] {
  const seen = new Set<string>();
  const frontier: GitCommit[] = [];
  const addTip = (hash: string | null) => {
    if (!hash || seen.has(hash) || !state.commits[hash]) return;
    seen.add(hash);
    frontier.push(state.commits[hash]);
  };

  addTip(state.refs.headCommit);
  for (const hash of Object.values(state.refs.branches)) addTip(hash);
  for (const hash of Object.values(state.refs.tags)) addTip(hash);
  for (const remote of Object.values(state.remotes)) {
    for (const hash of Object.values(remote.branches)) addTip(hash);
  }

  const result: GitCommit[] = [];
  while (frontier.length > 0) {
    frontier.sort((a, b) => {
      if (b.timestamp !== a.timestamp) return b.timestamp - a.timestamp;
      return b.hash.localeCompare(a.hash);
    });
    const next = frontier.shift();
    if (!next) break;
    result.push(next);
    for (const parent of next.parents) {
      addTip(parent);
    }
  }
  return result;
}

export function cmdLog(
  state: GitRepoState,
  args: readonly string[],
): GitCommandResult {
  const err = requireInitialized(state);
  if (err) return err;

  const { positionals, flags } = parseArgs(
    normalizeLogArgs(args),
    LOG_VALUE_FLAGS,
  );
  const all = hasFlag(flags, "all");
  const oneline = hasFlag(flags, "oneline");
  const graph = hasFlag(flags, "graph");
  const decorate = hasFlag(flags, "decorate");
  const stat = hasFlag(flags, "stat");
  const firstParent = hasFlag(flags, "first-parent");
  const maxRaw = getStringFlag(flags, "n", "max-count");
  const maxCount = maxRaw ? Number.parseInt(maxRaw, 10) : undefined;

  if (maxCount !== undefined && (Number.isNaN(maxCount) || maxCount < 0)) {
    return fail(state, `fatal: invalid max-count '${maxRaw}'`);
  }

  let commits: readonly GitCommit[];
  if (all) {
    const allCommits = collectAllTips(state);
    commits =
      maxCount !== undefined ? allCommits.slice(0, maxCount) : allCommits;
  } else {
    const startRef = positionals[0] ?? "HEAD";
    const startHash = resolveRef(state, startRef);
    if (!startHash) {
      if (startRef === "HEAD" && !state.refs.headCommit) {
        const branch = state.refs.headBranch ?? state.config.defaultBranch;
        return fail(
          state,
          `fatal: your current branch '${branch}' does not have any commits yet`,
        );
      }
      return fail(state, `fatal: unknown revision '${startRef}'`);
    }
    commits = walkHistory(state, startHash, { maxCount, firstParent });
  }

  const formatted = commits.map((c) =>
    formatCommitEntry(state, c, { oneline, graph, decorate, stat }),
  );
  return ok(state, formatted.join(oneline ? "\n" : "\n\n"));
}

export function cmdDiff(
  state: GitRepoState,
  args: readonly string[],
): GitCommandResult {
  const err = requireInitialized(state);
  if (err) return err;

  const dashIdx = args.indexOf("--");
  const optionArgs = dashIdx >= 0 ? args.slice(0, dashIdx) : args;
  const pathArgs =
    dashIdx >= 0 ? args.slice(dashIdx + 1).map(normalizePath) : [];

  const { positionals, flags } = parseArgs(optionArgs, new Set());
  const staged = hasFlag(flags, "staged", "cached");
  const statOnly = hasFlag(flags, "stat");

  let oldTree: Readonly<Record<string, string>>;
  let newTree: Readonly<Record<string, string>>;
  let filterPaths = pathArgs;

  if (staged) {
    oldTree = getHeadTree(state);
    newTree = state.stagingIndex;
    filterPaths =
      pathArgs.length > 0 ? pathArgs : positionals.map(normalizePath);
  } else if (positionals.length >= 2) {
    const hashA = resolveRef(state, positionals[0]);
    const hashB = resolveRef(state, positionals[1]);
    if (hashA && hashB) {
      oldTree = state.commits[hashA].tree;
      newTree = state.commits[hashB].tree;
    } else {
      oldTree = state.stagingIndex;
      newTree = state.workingDir;
      filterPaths = positionals.map(normalizePath);
    }
  } else if (positionals.length === 1) {
    const hash = resolveRef(state, positionals[0]);
    if (hash) {
      oldTree = state.commits[hash].tree;
      newTree = state.workingDir;
    } else {
      oldTree = state.stagingIndex;
      newTree = state.workingDir;
      filterPaths = [normalizePath(positionals[0])];
    }
  } else {
    oldTree = state.stagingIndex;
    newTree = state.workingDir;
  }

  if (statOnly) {
    const lines = collectStatLines(oldTree, newTree).filter((line) => {
      if (filterPaths.length === 0) return true;
      return filterPaths.some((p) => line.startsWith(` ${p} |`));
    });
    return ok(state, lines.join("\n"));
  }

  // For default `git diff`, exclude untracked files (only diff paths present in stagingIndex)
  const paths =
    !staged && positionals.length === 0 && filterPaths.length === 0
      ? Object.keys(oldTree)
      : filterPaths.length > 0
        ? filterPaths
        : undefined;

  return ok(state, diffTrees(oldTree, newTree, paths));
}

export function cmdShow(
  state: GitRepoState,
  args: readonly string[],
): GitCommandResult {
  const err = requireInitialized(state);
  if (err) return err;

  const { positionals, flags } = parseArgs(args, new Set());
  const target = positionals[0] ?? "HEAD";
  const oneline = hasFlag(flags, "oneline");
  const stat = hasFlag(flags, "stat");

  const colonIdx = target.indexOf(":");
  if (colonIdx > 0) {
    const rev = target.slice(0, colonIdx);
    const filePath = normalizePath(target.slice(colonIdx + 1));
    const hash = resolveRef(state, rev);
    if (!hash) {
      return fail(state, `fatal: invalid object name '${rev}'`);
    }
    const commit = state.commits[hash];
    if (!Object.hasOwn(commit.tree, filePath)) {
      return fail(
        state,
        `fatal: path '${filePath}' does not exist in '${rev}'`,
      );
    }
    return ok(state, commit.tree[filePath]);
  }

  const hash = resolveRef(state, target);
  if (!hash) {
    return fail(
      state,
      `fatal: ambiguous argument '${target}': unknown revision`,
    );
  }
  const commit = state.commits[hash];
  const tagObj = state.refs.tagObjects?.[target];
  const tagPrefix =
    tagObj?.annotated
      ? [
          `tag ${tagObj.name}`,
          `Tagger: ${tagObj.tagger}`,
          `Date:   ${new Date(tagObj.timestamp).toUTCString()}`,
          "",
          tagObj.message,
          "",
        ].join("\n")
      : "";
  const header = formatCommitEntry(state, commit, {
    oneline,
    graph: false,
    decorate: true,
    stat,
  });

  if (oneline || stat) {
    return ok(state, tagPrefix ? `${tagPrefix}${header}` : header);
  }

  const parentTree =
    commit.parents.length > 0
      ? (state.commits[commit.parents[0]]?.tree ?? {})
      : {};
  const body: string[] = [];
  const allPaths = new Set([
    ...Object.keys(parentTree),
    ...Object.keys(commit.tree),
  ]);
  for (const path of [...allPaths].sort()) {
    const oldVal = Object.hasOwn(parentTree, path) ? parentTree[path] : null;
    const newVal = Object.hasOwn(commit.tree, path) ? commit.tree[path] : null;
    const chunk = formatUnifiedDiff(path, oldVal, newVal);
    if (chunk) body.push(chunk);
  }

  const fullCommit = body.length > 0 ? `${header}\n\n${body.join("\n")}` : header;
  return ok(state, tagPrefix ? `${tagPrefix}${fullCommit}` : fullCommit);
}
