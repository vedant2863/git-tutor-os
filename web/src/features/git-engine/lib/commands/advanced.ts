import type {
  BisectState,
  CommitHash,
  GitCommandResult,
  GitRepoState,
  ParsedCommand,
  SubmoduleEntry,
  WorktreeEntry,
} from "../../types.ts";
import { isIgnored, matchIgnoreRule } from "../ignore.ts";
import { hasFlag, parseArgs } from "../parser.ts";
import {
  getCommitAncestors,
  getHeadCommit,
  listCommitsBetween,
  resolveRef,
  syncMainWorktree,
  updateHead,
} from "../refs.ts";
import {
  computeFileStatus,
  fail,
  normalizePath,
  ok,
  requireInitialized,
  shortHash,
  withUpdatedMeta,
} from "../state.ts";

const WORKTREE_VALUE_FLAGS = new Set(["b", "B"]);

function computeBisectCandidates(
  state: GitRepoState,
  bad: CommitHash,
  good: readonly CommitHash[],
): readonly CommitHash[] {
  const excluded = new Set<CommitHash>();
  for (const goodHash of good) {
    for (const anc of getCommitAncestors(state, goodHash)) {
      excluded.add(anc);
    }
  }
  const ordered = listCommitsBetween(state, null, bad);
  return ordered
    .map((commit) => commit.hash)
    .filter((hash) => !excluded.has(hash));
}

function advanceBisect(
  state: GitRepoState,
  bad: CommitHash,
  good: readonly CommitHash[],
  prevSteps: number,
): GitCommandResult {
  const candidates = computeBisectCandidates(state, bad, good);
  if (candidates.length === 0) {
    return fail(
      state,
      "error: no suspect commits remain between the marked good and bad revisions.",
    );
  }

  const untested = candidates.filter((hash) => hash !== bad);
  if (untested.length === 0) {
    const culpritHash = bad;
    const culpritCommit = state.commits[culpritHash];
    const refs = updateHead(state, culpritHash, { detached: true });
    const tree = culpritCommit?.tree ?? {};
    const bisect: BisectState = {
      active: true,
      bad,
      good,
      candidates,
      current: culpritHash,
      steps: prevSteps,
      culprit: culpritHash,
    };
    const nextState: GitRepoState = {
      ...state,
      refs,
      worktrees: syncMainWorktree(state, refs),
      workingDir: { ...tree },
      stagingIndex: { ...tree },
      bisect,
      meta: withUpdatedMeta(state, { bisectCulprit: culpritHash }),
    };
    return ok(
      nextState,
      [
        `${culpritHash} is the first bad commit`,
        `commit ${culpritHash}`,
        `    ${culpritCommit?.message ?? ""}`,
      ].join("\n"),
    );
  }

  const midIndex = Math.floor(untested.length / 2);
  const midHash = untested[midIndex];
  const midCommit = state.commits[midHash];
  const refs = updateHead(state, midHash, { detached: true });
  const tree = midCommit?.tree ?? {};
  const estSteps = Math.max(1, Math.ceil(Math.log2(untested.length)));
  const bisect: BisectState = {
    active: true,
    bad,
    good,
    candidates,
    current: midHash,
    steps: prevSteps,
    culprit: null,
  };
  const nextState: GitRepoState = {
    ...state,
    refs,
    worktrees: syncMainWorktree(state, refs),
    workingDir: { ...tree },
    stagingIndex: { ...tree },
    bisect,
  };
  return ok(
    nextState,
    `Bisecting: ${untested.length} revisions left to test after this (roughly ${estSteps} step${estSteps === 1 ? "" : "s"})\n[${shortHash(midHash)}] ${midCommit?.message ?? ""}`,
  );
}

export function cmdBisect(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { positionals } = parseArgs(parsed.args, new Set());
  const sub = positionals[0];

  if (!sub) {
    return fail(
      state,
      "usage: git bisect <start|bad|good|reset|log> [<rev>]",
    );
  }

  if (sub === "start") {
    const baseState: GitRepoState = {
      ...state,
      bisect: {
        active: true,
        bad: null,
        good: [],
        candidates: [],
        current: getHeadCommit(state),
        steps: 0,
        culprit: null,
      },
    };
    const badArg = positionals[1];
    const goodArgs = positionals.slice(2);
    if (!badArg) {
      return ok(baseState, "status: waiting for both good and bad commits");
    }
    const badHash = resolveRef(baseState, badArg);
    if (!badHash) {
      return fail(state, `Bad rev input: ${badArg}`);
    }
    const goodHashes: CommitHash[] = [];
    for (const ref of goodArgs) {
      const resolved = resolveRef(baseState, ref);
      if (!resolved) return fail(state, `Bad rev input: ${ref}`);
      if (!goodHashes.includes(resolved)) goodHashes.push(resolved);
    }
    if (goodHashes.length === 0) {
      return ok(
        {
          ...baseState,
          bisect: {
            ...baseState.bisect!,
            bad: badHash,
          },
        },
        "status: waiting for good commit(s), bad commit known",
      );
    }
    return advanceBisect(baseState, badHash, goodHashes, 0);
  }

  if (sub === "reset") {
    if (!state.bisect?.active) {
      return fail(state, "We are not bisecting.");
    }
    const targetRef = positionals[1];
    if (targetRef) {
      const targetHash = resolveRef(state, targetRef);
      if (!targetHash) {
        return fail(state, `error: invalid ref '${targetRef}'`);
      }
      const isBranch = Object.hasOwn(state.refs.branches, targetRef);
      const refs = isBranch
        ? updateHead(state, targetHash, { branch: targetRef })
        : updateHead(state, targetHash, { detached: true });
      const tree = state.commits[targetHash]?.tree ?? {};
      return ok(
        {
          ...state,
          refs,
          worktrees: syncMainWorktree(state, refs),
          workingDir: { ...tree },
          stagingIndex: { ...tree },
          bisect: null,
        },
        `HEAD is now at ${shortHash(targetHash)} ${state.commits[targetHash]?.message ?? ""}`,
      );
    }
    return ok({ ...state, bisect: null }, "Bisect session ended.");
  }

  if (sub === "log" || sub === "status") {
    if (!state.bisect?.active) {
      return fail(state, "We are not bisecting.");
    }
    const { bad, good, current, culprit, steps } = state.bisect;
    const lines = [
      `steps: ${steps}`,
      `bad: ${bad ? shortHash(bad) : "(unset)"}`,
      `good: ${good.length > 0 ? good.map(shortHash).join(", ") : "(unset)"}`,
      `current: ${current ? shortHash(current) : "(none)"}`,
    ];
    if (culprit) lines.push(`culprit: ${shortHash(culprit)}`);
    return ok(state, lines.join("\n"));
  }

  if (sub === "bad" || sub === "good") {
    if (!state.bisect?.active) {
      return fail(state, 'You need to start by "git bisect start"');
    }
    const targetRef = positionals[1] ?? "HEAD";
    const targetHash = resolveRef(state, targetRef);
    if (!targetHash) {
      return fail(state, `Bad rev input: ${targetRef}`);
    }

    const prev = state.bisect;
    const nextSteps = prev.steps + 1;
    const nextBad = sub === "bad" ? targetHash : prev.bad;
    const nextGood =
      sub === "good" && !prev.good.includes(targetHash)
        ? [...prev.good, targetHash]
        : prev.good;

    if (!nextBad) {
      return ok(
        { ...state, bisect: { ...prev, good: nextGood, steps: nextSteps } },
        "status: waiting for bad commit, good commit(s) known",
      );
    }
    if (nextGood.length === 0) {
      return ok(
        { ...state, bisect: { ...prev, bad: nextBad, steps: nextSteps } },
        "status: waiting for good commit(s), bad commit known",
      );
    }
    return advanceBisect(state, nextBad, nextGood, nextSteps);
  }

  return fail(state, `error: unknown bisect subcommand '${sub}'`);
}

export function cmdWorktree(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { positionals, flags } = parseArgs(parsed.args, WORKTREE_VALUE_FLAGS);
  const sub = positionals[0] ?? "list";

  if (sub === "list") {
    const lines = state.worktrees.map((wt) => {
      const hash = wt.commitHash ? shortHash(wt.commitHash) : "0000000";
      const label = wt.detached
        ? "(detached HEAD)"
        : `[${wt.branch ?? "none"}]`;
      return `${wt.path}  ${hash} ${label}`;
    });
    return ok(state, lines.join("\n"));
  }

  if (sub === "add") {
    const worktreePath = positionals[1];
    if (!worktreePath) {
      return fail(state, "usage: git worktree add [-b <new-branch>] <path> [<commit-ish>]");
    }
    if (state.worktrees.some((wt) => wt.path === worktreePath)) {
      return fail(state, `fatal: '${worktreePath}' already exists`);
    }

    const newBranch =
      typeof flags.b === "string"
        ? flags.b
        : typeof flags.B === "string"
          ? flags.B
          : undefined;
    const refArg = positionals[2];
    const targetHash = resolveRef(state, refArg ?? "HEAD");
    if (!targetHash) {
      return fail(state, `fatal: invalid reference: ${refArg ?? "HEAD"}`);
    }

    let branch: string | null = null;
    let detached = true;
    let branches = state.refs.branches;

    if (newBranch) {
      if (Object.hasOwn(branches, newBranch) && typeof flags.B !== "string") {
        return fail(state, `fatal: a branch named '${newBranch}' already exists`);
      }
      branches = { ...branches, [newBranch]: targetHash };
      branch = newBranch;
      detached = false;
    } else if (refArg && Object.hasOwn(branches, refArg)) {
      if (state.worktrees.some((wt) => wt.branch === refArg)) {
        return fail(
          state,
          `fatal: '${refArg}' is already checked out at another worktree`,
        );
      }
      branch = refArg;
      detached = false;
    }

    const entry: WorktreeEntry = {
      path: worktreePath,
      branch,
      commitHash: targetHash,
      detached,
      isMain: false,
    };
    const nextState: GitRepoState = {
      ...state,
      refs: { ...state.refs, branches },
      worktrees: [...state.worktrees, entry],
    };
    const commitMsg = state.commits[targetHash]?.message ?? "";
    const modeDesc = detached
      ? "detached HEAD"
      : `${newBranch ? "new branch" : "existing branch"} '${branch}'`;
    return ok(
      nextState,
      `Preparing worktree (${modeDesc})\nHEAD is now at ${shortHash(targetHash)} ${commitMsg}`,
    );
  }

  if (sub === "remove") {
    const worktreePath = positionals[1];
    if (!worktreePath) {
      return fail(state, "usage: git worktree remove <worktree>");
    }
    const existing = state.worktrees.find((wt) => wt.path === worktreePath);
    if (!existing) {
      return fail(state, `fatal: '${worktreePath}' is not a working tree`);
    }
    if (existing.isMain) {
      return fail(state, `fatal: '${worktreePath}' is a main working tree`);
    }
    return ok(
      {
        ...state,
        worktrees: state.worktrees.filter((wt) => wt.path !== worktreePath),
      },
      `Removed worktree '${worktreePath}'.`,
    );
  }

  if (sub === "prune") {
    const stale = state.worktrees.filter((wt) => !wt.isMain && wt.prunable);
    if (stale.length === 0) {
      return ok(state, "");
    }
    const nextWorktrees = state.worktrees.filter(
      (wt) => wt.isMain || !wt.prunable,
    );
    const lines = stale.map(
      (wt) => `Removing worktrees/${wt.path.split("/").pop() ?? wt.path}: gitdir file points to non-existent location`,
    );
    return ok({ ...state, worktrees: nextWorktrees }, lines.join("\n"));
  }

  return fail(state, `error: unknown worktree subcommand '${sub}'`);
}

function collectReachableCommits(state: GitRepoState): Set<CommitHash> {
  const reachable = new Set<CommitHash>();
  const seeds: CommitHash[] = [];

  const head = getHeadCommit(state);
  if (head) seeds.push(head);
  for (const hash of Object.values(state.refs.branches)) seeds.push(hash);
  for (const hash of Object.values(state.refs.tags)) seeds.push(hash);
  for (const remote of Object.values(state.remotes)) {
    for (const hash of Object.values(remote.branches)) seeds.push(hash);
    for (const hash of Object.values(remote.tags ?? {})) seeds.push(hash);
  }
  for (const wt of state.worktrees) {
    if (wt.commitHash) seeds.push(wt.commitHash);
  }

  for (const seed of seeds) {
    for (const anc of getCommitAncestors(state, seed)) {
      reachable.add(anc);
    }
  }
  return reachable;
}

export function cmdClean(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { flags } = parseArgs(parsed.args, new Set());
  const dryRun = hasFlag(flags, "n", "dry-run");
  const force = hasFlag(flags, "f", "force");
  const includeDirs = hasFlag(flags, "d");
  const includeIgnored = hasFlag(flags, "x");

  if (!dryRun && !force) {
    return fail(
      state,
      "fatal: clean.requireForce defaults to true and neither -i, -n, nor -f given; refusing to clean",
    );
  }

  const status = computeFileStatus(state);
  const gitignore = state.workingDir[".gitignore"];
  const targets = status.untracked.filter((file) => {
    if (!includeDirs && file.includes("/")) return false;
    if (!includeIgnored && isIgnored(file, gitignore)) return false;
    return true;
  });

  if (targets.length === 0) {
    return ok(state, "");
  }

  if (dryRun) {
    return ok(state, targets.map((file) => `Would remove ${file}`).join("\n"));
  }

  const nextWorking: Record<string, string> = { ...state.workingDir };
  for (const file of targets) {
    delete nextWorking[file];
  }
  return ok(
    { ...state, workingDir: nextWorking },
    targets.map((file) => `Removing ${file}`).join("\n"),
  );
}

export function cmdCheckIgnore(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { positionals, flags } = parseArgs(parsed.args, new Set());
  const verbose = hasFlag(flags, "v", "verbose");
  if (positionals.length === 0) {
    return fail(state, "fatal: no path specified");
  }

  const gitignore = state.workingDir[".gitignore"];
  const output: string[] = [];

  for (const rawPath of positionals) {
    const cleanPath = normalizePath(rawPath);
    const match = matchIgnoreRule(cleanPath, gitignore);
    if (match && (match.ignored || verbose)) {
      if (verbose) {
        output.push(`.gitignore:${match.lineNumber}:${match.pattern}\t${cleanPath}`);
      } else {
        output.push(cleanPath);
      }
    }
  }

  if (output.length === 0) {
    return { ok: false, stdout: "", stderr: "", nextState: state };
  }
  return ok(state, output.join("\n"));
}

export function cmdSubmodule(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { positionals } = parseArgs(parsed.args, new Set());
  const sub = positionals[0] ?? "status";
  const currentSubs = state.submodules ?? {};

  if (sub === "status") {
    const entries = Object.values(currentSubs).sort((a, b) =>
      a.path.localeCompare(b.path),
    );
    if (entries.length === 0) return ok(state, "");
    const lines = entries.map((entry) => {
      const prefix = entry.initialized ? " " : "-";
      return `${prefix}${entry.commitHash} ${entry.path}`;
    });
    return ok(state, lines.join("\n"));
  }

  if (sub === "add") {
    const url = positionals[1];
    if (!url) {
      return fail(state, "usage: git submodule add <repository> [<path>]");
    }
    const rawPath =
      positionals[2] ??
      url
        .split("/")
        .pop()
        ?.replace(/\.git$/, "") ??
      "submodule";
    const subPath = normalizePath(rawPath);
    if (Object.hasOwn(currentSubs, subPath)) {
      return fail(state, `fatal: '${subPath}' already exists in submodules`);
    }
    const commitHash =
      getHeadCommit(state) ?? "0000000000000000000000000000000000000001";
    const entry: SubmoduleEntry = {
      name: subPath,
      path: subPath,
      url,
      commitHash,
      initialized: true,
    };
    const gitmodulesEntry = `[submodule "${subPath}"]\n\tpath = ${subPath}\n\turl = ${url}\n`;
    const existingGitmodules = state.workingDir[".gitmodules"] ?? "";
    const nextGitmodules = existingGitmodules
      ? `${existingGitmodules.trimEnd()}\n${gitmodulesEntry}`
      : gitmodulesEntry;

    return ok(
      {
        ...state,
        submodules: { ...currentSubs, [subPath]: entry },
        workingDir: { ...state.workingDir, ".gitmodules": nextGitmodules },
      },
      `Adding submodule '${subPath}' from ${url}...`,
    );
  }

  if (sub === "update") {
    const entries = Object.values(currentSubs);
    if (entries.length === 0) return ok(state, "");
    const nextSubs: Record<string, SubmoduleEntry> = {};
    const lines: string[] = [];
    for (const entry of entries) {
      nextSubs[entry.path] = { ...entry, initialized: true };
      if (!entry.initialized) {
        lines.push(`Submodule path '${entry.path}': checked out '${entry.commitHash}'`);
      }
    }
    return ok(
      { ...state, submodules: nextSubs },
      lines.length > 0 ? lines.join("\n") : "Submodules are up to date.",
    );
  }

  return fail(state, `error: unknown submodule subcommand '${sub}'`);
}

export function cmdFsck(
  state: GitRepoState,
  _parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const reachable = collectReachableCommits(state);
  const dangling = Object.keys(state.commits)
    .filter((hash) => !reachable.has(hash))
    .sort();

  if (dangling.length === 0) {
    return ok(state, "Checking object directories: 100%, done.");
  }
  const lines = dangling.map((hash) => `dangling commit ${hash}`);
  return ok(state, lines.join("\n"));
}

export function cmdGc(
  state: GitRepoState,
  _parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const reachable = collectReachableCommits(state);
  const totalCommits = Object.keys(state.commits).length;
  const unreachableCount = totalCommits - reachable.size;
  return ok(
    state,
    `Enumerating objects: ${totalCommits}, done.\nCounting objects: 100% (${totalCommits}/${totalCommits}), done.\n${unreachableCount} unreachable commit${unreachableCount === 1 ? "" : "s"} kept in reflog window.`,
  );
}
