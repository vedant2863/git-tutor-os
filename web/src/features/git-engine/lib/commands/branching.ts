import type {
  CommitHash,
  GitCommandResult,
  GitRepoState,
  TagObject,
} from "../../types.ts";
import { getStringFlag, hasFlag, parseArgs } from "../parser.ts";
import {
  isAncestor,
  isValidRefName,
  resolveRef,
  syncMainWorktree,
  updateHead,
} from "../refs.ts";
import {
  appendReflog,
  fail,
  formatAuthor,
  getHeadTree,
  nextTimestamp,
  normalizePath,
  ok,
  requireInitialized,
} from "../state.ts";

const SWITCH_VALUE_FLAGS = new Set(["c", "create", "C", "force-create"]);
const CHECKOUT_VALUE_FLAGS = new Set(["b", "B"]);
const TAG_VALUE_FLAGS = new Set(["m", "message", "a"]);

function applyCheckoutTree(
  state: GitRepoState,
  targetHash: CommitHash,
): { readonly workingDir: Record<string, string>; readonly stagingIndex: Record<string, string> } | { readonly error: string } {
  const currentTree = getHeadTree(state);
  const targetTree = state.commits[targetHash].tree;
  const nextWork: Record<string, string> = { ...state.workingDir };

  const allFiles = new Set([
    ...Object.keys(currentTree),
    ...Object.keys(targetTree),
    ...Object.keys(state.stagingIndex),
  ]);

  for (const file of allFiles) {
    const inCurrent = Object.hasOwn(currentTree, file);
    const inTarget = Object.hasOwn(targetTree, file);
    const inWork = Object.hasOwn(state.workingDir, file);
    const inIndex = Object.hasOwn(state.stagingIndex, file);

    const workModified = inWork
      ? state.workingDir[file] !== currentTree[file]
      : inCurrent;
    const indexModified = inIndex
      ? state.stagingIndex[file] !== currentTree[file]
      : inCurrent;

    if (
      (workModified || indexModified) &&
      currentTree[file] !== targetTree[file]
    ) {
      if (inWork && !inCurrent && !inIndex && inTarget) {
        return {
          error: `error: The following untracked working tree file would be overwritten by checkout:\n\t${file}`,
        };
      }
      if (inCurrent || inIndex) {
        return {
          error: `error: Your local changes to the following files would be overwritten by checkout:\n\t${file}\nPlease commit your changes or stash them before you switch branches.`,
        };
      }
    }
  }

  for (const file of Object.keys(currentTree)) {
    if (!Object.hasOwn(targetTree, file)) {
      delete nextWork[file];
    }
  }
  for (const [file, content] of Object.entries(targetTree)) {
    nextWork[file] = content;
  }

  return {
    workingDir: nextWork,
    stagingIndex: { ...targetTree },
  };
}

function listBranches(
  state: GitRepoState,
  opts: { readonly all: boolean; readonly remotes: boolean; readonly verbose: boolean },
): string {
  const lines: string[] = [];

  if (!opts.remotes) {
    const branchNames = Object.keys(state.refs.branches).sort();
    for (const name of branchNames) {
      const hash = state.refs.branches[name];
      const isCurrent = !state.refs.detached && state.refs.headBranch === name;
      const prefix = isCurrent ? "* " : "  ";
      if (opts.verbose) {
        const msg = state.commits[hash]?.message ?? "";
        lines.push(`${prefix}${name} ${hash.slice(0, 7)} ${msg}`);
      } else {
        lines.push(`${prefix}${name}`);
      }
    }
  }

  if (opts.all || opts.remotes) {
    for (const remoteName of Object.keys(state.remotes).sort()) {
      const remote = state.remotes[remoteName];
      for (const branch of Object.keys(remote.branches).sort()) {
        const hash = remote.branches[branch];
        const label = opts.remotes
          ? `${remoteName}/${branch}`
          : `remotes/${remoteName}/${branch}`;
        if (opts.verbose) {
          const msg = state.commits[hash]?.message ?? "";
          lines.push(`  ${label} ${hash.slice(0, 7)} ${msg}`);
        } else {
          lines.push(`  ${label}`);
        }
      }
    }
  }

  return lines.join("\n");
}

export function cmdBranch(
  state: GitRepoState,
  args: readonly string[],
): GitCommandResult {
  const err = requireInitialized(state);
  if (err) return err;

  const { positionals, flags } = parseArgs(args, new Set());
  const deleteSafe = hasFlag(flags, "d", "delete");
  const deleteForce = hasFlag(flags, "D");
  const renameSafe = hasFlag(flags, "m", "move");
  const renameForce = hasFlag(flags, "M");
  const force = hasFlag(flags, "f", "force");
  const all = hasFlag(flags, "a", "all");
  const remotes = hasFlag(flags, "r", "remotes");
  const verbose = hasFlag(flags, "v", "verbose");

  if (deleteSafe || deleteForce) {
    const target = positionals[0];
    if (!target) return fail(state, "fatal: branch name required");
    if (!Object.hasOwn(state.refs.branches, target)) {
      return fail(state, `error: branch '${target}' not found.`);
    }
    if (!state.refs.detached && state.refs.headBranch === target) {
      return fail(
        state,
        `error: Cannot delete branch '${target}' checked out at '/repo'`,
      );
    }
    const targetHash = state.refs.branches[target];
    if (
      deleteSafe &&
      !deleteForce &&
      state.refs.headCommit &&
      !isAncestor(state, targetHash, state.refs.headCommit)
    ) {
      return fail(
        state,
        `error: The branch '${target}' is not fully merged.\nIf you are sure you want to delete it, run 'git branch -D ${target}'.`,
      );
    }
    const nextBranches = { ...state.refs.branches };
    delete nextBranches[target];
    return ok(
      { ...state, refs: { ...state.refs, branches: nextBranches } },
      `Deleted branch ${target} (was ${targetHash.slice(0, 7)}).`,
    );
  }

  if (renameSafe || renameForce) {
    if (positionals.length === 0) {
      return fail(state, "fatal: branch name required");
    }
    const oldName =
      positionals.length === 1 ? state.refs.headBranch : positionals[0];
    const newName =
      positionals.length === 1 ? positionals[0] : positionals[1];
    if (!oldName) {
      return fail(state, "fatal: cannot rename detached HEAD");
    }
    if (!Object.hasOwn(state.refs.branches, oldName)) {
      return fail(state, `error: refname refs/heads/${oldName} not found`);
    }
    if (!isValidRefName(newName)) {
      return fail(state, `fatal: '${newName}' is not a valid branch name.`);
    }
    if (
      !renameForce &&
      Object.hasOwn(state.refs.branches, newName) &&
      newName !== oldName
    ) {
      return fail(state, `fatal: a branch named '${newName}' already exists`);
    }

    const nextBranches = { ...state.refs.branches };
    nextBranches[newName] = nextBranches[oldName];
    if (newName !== oldName) delete nextBranches[oldName];
    const nextRefs = {
      ...state.refs,
      headBranch: state.refs.headBranch === oldName ? newName : state.refs.headBranch,
      branches: nextBranches,
    };
    return ok(
      {
        ...state,
        refs: nextRefs,
        worktrees: syncMainWorktree(state, nextRefs),
      },
      "",
    );
  }

  if (positionals.length === 0) {
    return ok(state, listBranches(state, { all, remotes, verbose }));
  }

  const branchName = positionals[0];
  const startRef = positionals[1] ?? "HEAD";
  if (!isValidRefName(branchName)) {
    return fail(state, `fatal: '${branchName}' is not a valid branch name.`);
  }
  if (!force && Object.hasOwn(state.refs.branches, branchName)) {
    return fail(state, `fatal: a branch named '${branchName}' already exists`);
  }
  const targetHash = resolveRef(state, startRef);
  if (!targetHash) {
    return fail(state, `fatal: not a valid object name: '${startRef}'.`);
  }

  return ok(
    {
      ...state,
      refs: {
        ...state.refs,
        branches: { ...state.refs.branches, [branchName]: targetHash },
      },
    },
    "",
  );
}

function performSwitchToBranch(
  state: GitRepoState,
  targetBranch: string,
  createNew: boolean,
  forceCreate: boolean,
  startRef?: string,
): GitCommandResult {
  if (state.conflictFiles.length > 0) {
    return fail(state, "error: you need to resolve your current index first");
  }

  const fromLabel = state.refs.detached
    ? (state.refs.headCommit?.slice(0, 7) ?? "HEAD")
    : (state.refs.headBranch ?? state.config.defaultBranch);

  if (createNew || forceCreate) {
    if (!isValidRefName(targetBranch)) {
      return fail(state, `fatal: '${targetBranch}' is not a valid branch name.`);
    }
    if (!forceCreate && Object.hasOwn(state.refs.branches, targetBranch)) {
      return fail(state, `fatal: a branch named '${targetBranch}' already exists`);
    }
    const baseHash = resolveRef(state, startRef ?? "HEAD");
    if (!baseHash) {
      return fail(state, `fatal: invalid reference: ${startRef ?? "HEAD"}`);
    }
    const applied = applyCheckoutTree(state, baseHash);
    if ("error" in applied) return fail(state, applied.error);

    const nextRefs = updateHead(state, baseHash, { branch: targetBranch });
    return ok(
      {
        ...state,
        workingDir: applied.workingDir,
        stagingIndex: applied.stagingIndex,
        refs: nextRefs,
        worktrees: syncMainWorktree(state, nextRefs),
        reflog: appendReflog(
          state,
          baseHash,
          "checkout",
          `moving from ${fromLabel} to ${targetBranch}`,
        ),
      },
      `Switched to a new branch '${targetBranch}'`,
    );
  }

  if (!Object.hasOwn(state.refs.branches, targetBranch)) {
    return fail(state, `fatal: invalid reference: ${targetBranch}`);
  }

  const targetHash = state.refs.branches[targetBranch];
  const applied = applyCheckoutTree(state, targetHash);
  if ("error" in applied) return fail(state, applied.error);

  const nextRefs = updateHead(state, targetHash, { branch: targetBranch });
  const alreadyOnBranch =
    !state.refs.detached && state.refs.headBranch === targetBranch;
  return ok(
    {
      ...state,
      workingDir: applied.workingDir,
      stagingIndex: applied.stagingIndex,
      refs: nextRefs,
      worktrees: syncMainWorktree(state, nextRefs),
      reflog: alreadyOnBranch
        ? state.reflog
        : appendReflog(
            state,
            targetHash,
            "checkout",
            `moving from ${fromLabel} to ${targetBranch}`,
          ),
    },
    alreadyOnBranch
      ? `Already on '${targetBranch}'`
      : `Switched to branch '${targetBranch}'`,
  );
}

function performDetach(
  state: GitRepoState,
  ref: string,
): GitCommandResult {
  if (state.conflictFiles.length > 0) {
    return fail(state, "error: you need to resolve your current index first");
  }
  const targetHash = resolveRef(state, ref);
  if (!targetHash) {
    return fail(state, `fatal: invalid reference: ${ref}`);
  }

  const applied = applyCheckoutTree(state, targetHash);
  if ("error" in applied) return fail(state, applied.error);

  const fromLabel = state.refs.detached
    ? (state.refs.headCommit?.slice(0, 7) ?? "HEAD")
    : (state.refs.headBranch ?? state.config.defaultBranch);
  const nextRefs = updateHead(state, targetHash, { detached: true });
  const msg = state.commits[targetHash]?.message ?? "";
  return ok(
    {
      ...state,
      workingDir: applied.workingDir,
      stagingIndex: applied.stagingIndex,
      refs: nextRefs,
      worktrees: syncMainWorktree(state, nextRefs),
      reflog: appendReflog(
        state,
        targetHash,
        "checkout",
        `moving from ${fromLabel} to ${targetHash.slice(0, 7)}`,
      ),
    },
    `Note: switching to '${ref}'.\nYou are in 'detached HEAD' state.\nHEAD is now at ${targetHash.slice(0, 7)} ${msg}`,
  );
}

export function cmdSwitch(
  state: GitRepoState,
  args: readonly string[],
): GitCommandResult {
  const err = requireInitialized(state);
  if (err) return err;

  const { positionals, flags } = parseArgs(args, SWITCH_VALUE_FLAGS);
  const createBranch = getStringFlag(flags, "c", "create");
  const forceCreateBranch = getStringFlag(flags, "C", "force-create");
  const detach = hasFlag(flags, "d", "detach");

  if (createBranch || forceCreateBranch) {
    const branchName = (forceCreateBranch ?? createBranch)!;
    return performSwitchToBranch(
      state,
      branchName,
      Boolean(createBranch),
      Boolean(forceCreateBranch),
      positionals[0],
    );
  }

  const target = positionals[0];
  if (!target) {
    return fail(state, "fatal: missing branch or commit argument");
  }

  if (detach) {
    return performDetach(state, target);
  }

  if (!Object.hasOwn(state.refs.branches, target)) {
    const maybeHash = resolveRef(state, target);
    if (maybeHash) {
      return fail(
        state,
        `fatal: a branch is expected, got commit '${target}'\nhint: Use 'git switch --detach ${target}' to detach HEAD.`,
      );
    }
    return fail(state, `fatal: invalid reference: ${target}`);
  }

  return performSwitchToBranch(state, target, false, false);
}

export function cmdCheckout(
  state: GitRepoState,
  args: readonly string[],
): GitCommandResult {
  const err = requireInitialized(state);
  if (err) return err;

  const dashIdx = args.indexOf("--");
  if (dashIdx >= 0) {
    const refPart = args.slice(0, dashIdx);
    const filePaths = args.slice(dashIdx + 1).map(normalizePath);
    if (filePaths.length === 0) {
      return fail(state, "fatal: missing path argument after '--'");
    }

    let sourceTree: Readonly<Record<string, string>> = state.stagingIndex;
    if (refPart.length > 0) {
      const hash = resolveRef(state, refPart[0]);
      if (!hash) {
        return fail(state, `fatal: invalid reference: ${refPart[0]}`);
      }
      sourceTree = state.commits[hash].tree;
    }

    const nextWork: Record<string, string> = { ...state.workingDir };
    const nextIndex: Record<string, string> = { ...state.stagingIndex };
    for (const file of filePaths) {
      if (!Object.hasOwn(sourceTree, file)) {
        return fail(state, `error: pathspec '${file}' did not match any file(s) known to git`);
      }
      nextWork[file] = sourceTree[file];
      if (refPart.length > 0) nextIndex[file] = sourceTree[file];
    }
    return ok({ ...state, workingDir: nextWork, stagingIndex: nextIndex }, "");
  }

  const { positionals, flags } = parseArgs(args, CHECKOUT_VALUE_FLAGS);
  const createBranch = getStringFlag(flags, "b");
  const forceCreateBranch = getStringFlag(flags, "B");

  if (createBranch || forceCreateBranch) {
    const branchName = (forceCreateBranch ?? createBranch)!;
    return performSwitchToBranch(
      state,
      branchName,
      Boolean(createBranch),
      Boolean(forceCreateBranch),
      positionals[0],
    );
  }

  const target = positionals[0];
  if (!target) {
    return fail(state, "usage: git checkout [-b] <branch|commit>");
  }

  if (Object.hasOwn(state.refs.branches, target)) {
    return performSwitchToBranch(state, target, false, false);
  }

  return performDetach(state, target);
}

export function cmdTag(
  state: GitRepoState,
  args: readonly string[],
): GitCommandResult {
  const err = requireInitialized(state);
  if (err) return err;

  const { positionals, flags } = parseArgs(args, TAG_VALUE_FLAGS);
  const deleteFlag = hasFlag(flags, "d", "delete");
  const listFlag = hasFlag(flags, "l", "list");
  const showNotes = hasFlag(flags, "n");
  const annotatedName = getStringFlag(flags, "a");
  const customMessage = getStringFlag(flags, "m", "message");

  if (deleteFlag) {
    const tagName = positionals[0];
    if (!tagName) return fail(state, "fatal: tag name required");
    if (!Object.hasOwn(state.refs.tags, tagName)) {
      return fail(state, `error: tag '${tagName}' not found.`);
    }
    const hash = state.refs.tags[tagName];
    const nextTags = { ...state.refs.tags };
    delete nextTags[tagName];
    const nextTagObjects = { ...(state.refs.tagObjects ?? {}) };
    delete nextTagObjects[tagName];
    return ok(
      {
        ...state,
        refs: { ...state.refs, tags: nextTags, tagObjects: nextTagObjects },
      },
      `Deleted tag '${tagName}' (was ${hash.slice(0, 7)})`,
    );
  }

  if (listFlag || showNotes || (!annotatedName && positionals.length === 0)) {
    const names = Object.keys(state.refs.tags).sort();
    if (!showNotes) {
      return ok(state, names.join("\n"));
    }
    const tagObjects = state.refs.tagObjects ?? {};
    const lines = names.map((name) => {
      const obj = tagObjects[name];
      const msg = obj?.annotated
        ? obj.message
        : (state.commits[state.refs.tags[name]]?.message ?? "");
      return `${name.padEnd(16)}${msg}`;
    });
    return ok(state, lines.join("\n"));
  }

  const tagName = annotatedName ?? positionals[0];
  const refArg = annotatedName ? positionals[0] : positionals[1];
  if (!isValidRefName(tagName)) {
    return fail(state, `fatal: '${tagName}' is not a valid tag name.`);
  }
  if (!hasFlag(flags, "f", "force") && Object.hasOwn(state.refs.tags, tagName)) {
    return fail(state, `fatal: tag '${tagName}' already exists`);
  }

  const targetHash = resolveRef(state, refArg ?? "HEAD");
  if (!targetHash) {
    return fail(state, `fatal: Failed to resolve '${refArg ?? "HEAD"}' as a valid ref.`);
  }

  const isAnnotated = Boolean(annotatedName || customMessage !== undefined);
  const tagObj: TagObject = {
    name: tagName,
    hash: targetHash,
    annotated: isAnnotated,
    message: isAnnotated
      ? (customMessage ?? `Tag ${tagName}`)
      : (state.commits[targetHash]?.message ?? ""),
    tagger: formatAuthor(state.config),
    timestamp: nextTimestamp(state),
  };

  return ok(
    {
      ...state,
      refs: {
        ...state.refs,
        tags: { ...state.refs.tags, [tagName]: targetHash },
        tagObjects: { ...(state.refs.tagObjects ?? {}), [tagName]: tagObj },
      },
      nextSeq: state.nextSeq + 1,
    },
    "",
  );
}
