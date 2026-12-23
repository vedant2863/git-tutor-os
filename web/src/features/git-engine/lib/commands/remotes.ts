import type {
  GitCommandResult,
  GitRepoState,
  ParsedCommand,
  RemoteState,
} from "../../types.ts";
import { hasFlag, parseArgs } from "../parser.ts";
import {
  getHeadBranch,
  getHeadCommit,
  isAncestor,
  syncMainWorktree,
  updateHead,
} from "../refs.ts";
import {
  appendReflog,
  fail,
  nextTimestamp,
  normalizePath,
  ok,
  requireInitialized,
  shortHash,
  withUpdatedMeta,
} from "../state.ts";
import { cmdMerge, cmdRebase } from "./history/index.ts";

export function cmdRemote(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { positionals, flags } = parseArgs(parsed.args, new Set());
  const sub = positionals[0];
  const verbose = hasFlag(flags, "v", "verbose");

  if (!sub) {
    const names = Object.keys(state.remotes).sort();
    if (names.length === 0) return ok(state, "");
    if (verbose) {
      const lines = names.flatMap((name) => {
        const url = state.remotes[name].url;
        return [`${name}\t${url} (fetch)`, `${name}\t${url} (push)`];
      });
      return ok(state, lines.join("\n"));
    }
    return ok(state, names.join("\n"));
  }

  if (sub === "add") {
    const name = positionals[1];
    const url = positionals[2];
    if (!name || !url) {
      return fail(state, "usage: git remote add <name> <url>");
    }
    if (Object.hasOwn(state.remotes, name)) {
      return fail(state, `error: remote ${name} already exists.`);
    }
    const remote: RemoteState = { name, url, branches: {} };
    return ok(
      { ...state, remotes: { ...state.remotes, [name]: remote } },
      "",
    );
  }

  if (sub === "remove" || sub === "rm") {
    const name = positionals[1];
    if (!name || !Object.hasOwn(state.remotes, name)) {
      return fail(state, `error: No such remote: '${name ?? ""}'`);
    }
    const nextRemotes = { ...state.remotes };
    delete nextRemotes[name];
    return ok({ ...state, remotes: nextRemotes }, "");
  }

  if (sub === "get-url") {
    const name = positionals[1];
    if (!name || !Object.hasOwn(state.remotes, name)) {
      return fail(state, `error: No such remote '${name ?? ""}'`);
    }
    return ok(state, state.remotes[name].url);
  }

  if (sub === "set-url") {
    const name = positionals[1];
    const url = positionals[2];
    if (!name || !url) {
      return fail(state, "usage: git remote set-url <name> <newurl>");
    }
    if (!Object.hasOwn(state.remotes, name)) {
      return fail(state, `error: No such remote '${name}'`);
    }
    return ok(
      {
        ...state,
        remotes: {
          ...state.remotes,
          [name]: { ...state.remotes[name], url },
        },
      },
      "",
    );
  }

  return fail(state, `error: unknown subcommand: ${sub}`);
}

export function cmdFetch(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { positionals, flags } = parseArgs(parsed.args, new Set());
  const remoteName = positionals[0] ?? "origin";
  const fetchTags = hasFlag(flags, "tags");
  const remote = state.remotes[remoteName];
  if (!remote) {
    return fail(state, `fatal: '${remoteName}' does not appear to be a git repository`);
  }

  const remoteTags = remote.tags ?? {};
  const nextLocalTags = fetchTags
    ? { ...state.refs.tags, ...remoteTags }
    : state.refs.tags;

  const nextRemote: RemoteState = {
    ...remote,
    lastFetch: nextTimestamp(state),
  };
  const nextState: GitRepoState = {
    ...state,
    refs: { ...state.refs, tags: nextLocalTags },
    remotes: { ...state.remotes, [remoteName]: nextRemote },
    nextSeq: state.nextSeq + 1,
  };
  const branchCount = Object.keys(remote.branches).length;
  const tagCount = fetchTags ? Object.keys(remoteTags).length : 0;
  const tagNote = fetchTags && tagCount > 0 ? `\nFetched ${tagCount} tag${tagCount === 1 ? "" : "s"}.` : "";
  const note =
    branchCount > 0 || tagCount > 0
      ? `From ${remote.url}\nFetched ${branchCount} branch ref${branchCount === 1 ? "" : "s"} from ${remoteName}.${tagNote}`
      : `From ${remote.url}\nAlready up to date.`;
  return ok(nextState, note);
}

export function cmdPull(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { positionals, flags } = parseArgs(parsed.args, new Set());
  const remoteName = positionals[0] ?? "origin";
  const remote = state.remotes[remoteName];
  if (!remote) {
    return fail(state, `fatal: '${remoteName}' does not appear to be a git repository`);
  }

  const useRebase = hasFlag(flags, "rebase");
  const branch =
    positionals[1] ?? getHeadBranch(state) ?? remote.trackingBranch;
  if (!branch || !Object.hasOwn(remote.branches, branch)) {
    return fail(state, `fatal: couldn't find remote ref ${branch ?? "(none)"}`);
  }

  const remoteTip = remote.branches[branch];
  const headCommit = getHeadCommit(state);
  const fetchedState: GitRepoState = {
    ...state,
    remotes: {
      ...state.remotes,
      [remoteName]: { ...remote, lastFetch: nextTimestamp(state) },
    },
    nextSeq: state.nextSeq + 1,
  };

  if (headCommit && (headCommit === remoteTip || isAncestor(fetchedState, remoteTip, headCommit))) {
    return ok(
      {
        ...fetchedState,
        meta: withUpdatedMeta(fetchedState, { lastPullType: "up-to-date" }),
      },
      "Already up to date.",
    );
  }

  if (!headCommit || isAncestor(fetchedState, headCommit, remoteTip)) {
    const targetTree = fetchedState.commits[remoteTip]?.tree ?? {};
    const refs = updateHead(fetchedState, remoteTip);
    const nextState: GitRepoState = {
      ...fetchedState,
      refs,
      worktrees: syncMainWorktree(fetchedState, refs),
      workingDir: { ...targetTree },
      stagingIndex: { ...targetTree },
      reflog: appendReflog(
        fetchedState,
        remoteTip,
        "pull",
        `${remoteName} ${branch}: Fast-forward`,
      ),
      meta: withUpdatedMeta(fetchedState, { lastPullType: "fast-forward" }),
    };
    return ok(
      nextState,
      `From ${remote.url}\nUpdating ${headCommit ? shortHash(headCommit) : "0000000"}..${shortHash(remoteTip)}\nFast-forward`,
    );
  }

  const remoteRef = `${remoteName}/${branch}`;
  const synthetic: ParsedCommand = {
    ...parsed,
    subcommand: useRebase ? "rebase" : "merge",
    args: [remoteRef],
    positionals: [remoteRef],
    flags: {},
  };

  const result = useRebase
    ? cmdRebase(fetchedState, synthetic)
    : cmdMerge(fetchedState, synthetic);
  return {
    ...result,
    nextState: {
      ...result.nextState,
      meta: withUpdatedMeta(result.nextState, {
        lastPullType: useRebase ? "rebase" : "merge",
      }),
    },
  };
}

export function cmdPush(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const initErr = requireInitialized(state);
  if (initErr) return initErr;

  const { positionals, flags } = parseArgs(parsed.args, new Set());
  const remoteName = positionals[0] ?? "origin";
  const remote = state.remotes[remoteName];
  if (!remote) {
    return fail(state, `fatal: '${remoteName}' does not appear to be a git repository`);
  }

  const pushAllTags = hasFlag(flags, "tags");
  const deleteRemoteRef = hasFlag(flags, "delete", "d");
  const refArg = positionals[1];

  // Delete a remote tag or branch: `git push <remote> --delete <ref>`
  if (deleteRemoteRef) {
    if (!refArg) {
      return fail(state, "fatal: missing ref name for --delete");
    }
    const existingTags = { ...(remote.tags ?? {}) };
    if (Object.hasOwn(existingTags, refArg)) {
      delete existingTags[refArg];
      const nextRemote: RemoteState = {
        ...remote,
        tags: existingTags,
        lastPush: nextTimestamp(state),
      };
      return ok(
        {
          ...state,
          remotes: { ...state.remotes, [remoteName]: nextRemote },
          nextSeq: state.nextSeq + 1,
        },
        `To ${remote.url}\n - [deleted]         ${refArg}`,
      );
    }
    if (Object.hasOwn(remote.branches, refArg)) {
      if (remote.protectedBranches?.includes(refArg)) {
        return fail(
          state,
          `remote: error: cannot delete protected branch '${refArg}'.`,
        );
      }
      const nextBranches = { ...remote.branches };
      delete nextBranches[refArg];
      const nextRemote: RemoteState = {
        ...remote,
        branches: nextBranches,
        lastPush: nextTimestamp(state),
      };
      return ok(
        {
          ...state,
          remotes: { ...state.remotes, [remoteName]: nextRemote },
          nextSeq: state.nextSeq + 1,
        },
        `To ${remote.url}\n - [deleted]         ${refArg}`,
      );
    }
    return fail(state, `error: unable to delete '${refArg}': remote ref does not exist`);
  }

  // Push all local tags: `git push <remote> --tags`
  if (pushAllTags && !refArg) {
    const tagEntries = Object.entries(state.refs.tags);
    const nextRemote: RemoteState = {
      ...remote,
      tags: { ...(remote.tags ?? {}), ...state.refs.tags },
      lastPush: nextTimestamp(state),
    };
    const summary =
      tagEntries.length > 0
        ? tagEntries
            .map(([name]) => ` * [new tag]         ${name} -> ${name}`)
            .join("\n")
        : "Everything up-to-date";
    return ok(
      {
        ...state,
        remotes: { ...state.remotes, [remoteName]: nextRemote },
        nextSeq: state.nextSeq + 1,
      },
      `To ${remote.url}\n${summary}`,
    );
  }

  // Push a single local tag: `git push <remote> <tag>`
  if (
    refArg &&
    Object.hasOwn(state.refs.tags, refArg) &&
    !Object.hasOwn(state.refs.branches, refArg)
  ) {
    const nextRemote: RemoteState = {
      ...remote,
      tags: { ...(remote.tags ?? {}), [refArg]: state.refs.tags[refArg] },
      lastPush: nextTimestamp(state),
    };
    return ok(
      {
        ...state,
        remotes: { ...state.remotes, [remoteName]: nextRemote },
        nextSeq: state.nextSeq + 1,
      },
      `To ${remote.url}\n * [new tag]         ${refArg} -> ${refArg}`,
    );
  }

  const branch = refArg ?? getHeadBranch(state);
  if (!branch) {
    return fail(
      state,
      "fatal: You are not currently on a branch.\nTo push the history leading to the current (detached HEAD) state now, specify a branch name.",
    );
  }

  if (remote.protectedBranches?.includes(branch)) {
    return fail(
      state,
      [
        `remote: error: GH006: Protected branch update failed for refs/heads/${branch}.`,
        `remote: error: Direct pushes to '${branch}' are blocked.`,
        "hint: Push your changes to a feature branch and open a Pull Request instead.",
      ].join("\n"),
    );
  }

  const localTip = state.refs.branches[branch] ?? getHeadCommit(state);
  if (!localTip) {
    return fail(state, `error: src refspec ${branch} does not match any`);
  }

  const setUpstream = hasFlag(flags, "u", "set-upstream");
  const forceWithLease = hasFlag(flags, "force-with-lease");
  const force = hasFlag(flags, "force", "f");
  const remoteTip = remote.branches[branch];

  if (
    remoteTip &&
    remoteTip !== localTip &&
    !isAncestor(state, remoteTip, localTip) &&
    !force &&
    !forceWithLease
  ) {
    return fail(
      state,
      [
        ` ! [rejected]        ${branch} -> ${branch} (non-fast-forward)`,
        `error: failed to push some refs to '${remote.url}'`,
        "hint: Updates were rejected because the tip of your current branch is behind",
        "hint: its remote counterpart. Use 'git pull' or 'git push --force-with-lease'.",
      ].join("\n"),
    );
  }

  const isForced = Boolean(
    remoteTip &&
      remoteTip !== localTip &&
      !isAncestor(state, remoteTip, localTip),
  );
  const nextRemote: RemoteState = {
    ...remote,
    branches: { ...remote.branches, [branch]: localTip },
    ...(setUpstream ? { trackingBranch: branch } : {}),
    lastPush: nextTimestamp(state),
  };

  const nextState: GitRepoState = {
    ...state,
    remotes: { ...state.remotes, [remoteName]: nextRemote },
    nextSeq: state.nextSeq + 1,
    meta: withUpdatedMeta(state, {
      forcePushed: state.meta.forcePushed || isForced || force || forceWithLease,
      lastPushForceWithLease: forceWithLease,
    }),
  };

  const prefix = remoteTip
    ? `${shortHash(remoteTip)}..${shortHash(localTip)}`
    : `* [new branch]`;
  const tag = isForced ? " (forced update)" : "";
  const upstreamNote = setUpstream
    ? `\nbranch '${branch}' set up to track '${remoteName}/${branch}'.`
    : "";
  return ok(
    nextState,
    `To ${remote.url}\n   ${prefix}  ${branch} -> ${branch}${tag}${upstreamNote}`,
  );
}

export function cmdShellLs(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const { positionals } = parseArgs(parsed.args, new Set());
  const rawFilter = positionals[0];
  const filter = rawFilter ? normalizePath(rawFilter) : "";
  const files = Object.keys(state.workingDir)
    .sort()
    .filter((file) => !filter || file === filter || file.startsWith(`${filter}/`));
  return ok(state, files.join("\n"));
}

export function cmdShellCat(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const { positionals } = parseArgs(parsed.args, new Set());
  if (positionals.length === 0) {
    return fail(state, "cat: missing file operand");
  }
  const chunks: string[] = [];
  for (const rawPath of positionals) {
    const file = normalizePath(rawPath);
    if (!Object.hasOwn(state.workingDir, file)) {
      return fail(state, `cat: ${rawPath}: No such file or directory`);
    }
    chunks.push(state.workingDir[file]);
  }
  return ok(state, chunks.join(""));
}

export function cmdShellEcho(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const rawArgs = parsed.redirect
    ? parsed.redirect.beforeTokens.slice(1)
    : parsed.args;
  const noNewline = rawArgs[0] === "-n";
  const textParts = noNewline ? rawArgs.slice(1) : rawArgs;
  const text = textParts.join(" ") + (noNewline ? "" : "\n");

  if (parsed.redirect) {
    const target = normalizePath(parsed.redirect.target);
    if (!target) {
      return fail(state, "echo: invalid redirect target");
    }
    const existing = state.workingDir[target] ?? "";
    const content =
      parsed.redirect.operator === ">>" ? `${existing}${text}` : text;
    return ok(
      { ...state, workingDir: { ...state.workingDir, [target]: content } },
      "",
    );
  }

  return ok(state, text);
}

export function cmdShellTouch(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const { positionals } = parseArgs(parsed.args, new Set());
  if (positionals.length === 0) {
    return fail(state, "touch: missing file operand");
  }
  const nextWorking: Record<string, string> = { ...state.workingDir };
  for (const rawPath of positionals) {
    const file = normalizePath(rawPath);
    if (file && !Object.hasOwn(nextWorking, file)) {
      nextWorking[file] = "";
    }
  }
  return ok({ ...state, workingDir: nextWorking }, "");
}

export function cmdShellRm(
  state: GitRepoState,
  parsed: ParsedCommand,
): GitCommandResult {
  const { positionals, flags } = parseArgs(parsed.args, new Set());
  const force = hasFlag(flags, "f", "force");
  if (positionals.length === 0) {
    return fail(state, "rm: missing operand");
  }
  const nextWorking: Record<string, string> = { ...state.workingDir };
  for (const rawPath of positionals) {
    const file = normalizePath(rawPath);
    if (!Object.hasOwn(nextWorking, file)) {
      if (!force) {
        return fail(state, `rm: cannot remove '${rawPath}': No such file or directory`);
      }
      continue;
    }
    delete nextWorking[file];
  }
  return ok({ ...state, workingDir: nextWorking }, "");
}

export function cmdShellClear(state: GitRepoState): GitCommandResult {
  return ok(state, "");
}

export function cmdShellHelp(state: GitRepoState): GitCommandResult {
  return ok(
    state,
    [
      "Git Tutor OS virtual terminal — supported commands:",
      "  Setup:     git init, git config, git status, git log, git diff, git show",
      "  Staging:   git add, git restore, git rm, git commit",
      "  Branching: git branch, git switch, git checkout, git tag",
      "  History:   git merge, git rebase, git cherry-pick, git revert, git reset",
      "  Recovery:  git stash, git reflog",
      "  Advanced:  git bisect, git worktree",
      "  Remotes:   git remote, git fetch, git pull, git push",
      "  Shell:     ls, cat, echo (> / >>), touch, rm, clear, help",
    ].join("\n"),
  );
}
