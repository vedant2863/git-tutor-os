import type { GitCommandResult, GitRepoState } from "../types.ts";
import { parseCommand } from "./parser.ts";
import { appendCommandLog, fail, ok } from "./state.ts";
import {
  cmdConfig,
  cmdDiff,
  cmdInit,
  cmdLog,
  cmdShow,
  cmdStatus,
} from "./commands/setup.ts";
import {
  cmdAdd,
  cmdCommit,
  cmdRestore,
  cmdRm,
} from "./commands/staging.ts";
import {
  cmdBranch,
  cmdCheckout,
  cmdSwitch,
  cmdTag,
} from "./commands/branching.ts";
import {
  cmdCherryPick,
  cmdMerge,
  cmdRebase,
  cmdReset,
  cmdRevert,
} from "./commands/history/index.ts";
import { cmdReflog, cmdStash } from "./commands/recovery.ts";
import {
  cmdBisect,
  cmdCheckIgnore,
  cmdClean,
  cmdFsck,
  cmdGc,
  cmdSubmodule,
  cmdWorktree,
} from "./commands/advanced.ts";
import {
  cmdFetch,
  cmdPull,
  cmdPush,
  cmdRemote,
  cmdShellCat,
  cmdShellClear,
  cmdShellEcho,
  cmdShellHelp,
  cmdShellLs,
  cmdShellRm,
  cmdShellTouch,
} from "./commands/remotes.ts";

const GIT_USAGE =
  "usage: git <command> [<args>]\nRun 'help' to see supported Git and shell commands.";

function dispatchGitCommand(
  state: GitRepoState,
  parsed: ReturnType<typeof parseCommand>,
): GitCommandResult {
  const { subcommand, args } = parsed;
  if (!subcommand) {
    return ok(state, GIT_USAGE);
  }

  switch (subcommand) {
    case "init":
      return cmdInit(state, args);
    case "config":
      return cmdConfig(state, args);
    case "status":
      return cmdStatus(state, args);
    case "log":
      return cmdLog(state, args);
    case "diff":
      return cmdDiff(state, args);
    case "show":
      return cmdShow(state, args);
    case "add":
      return cmdAdd(state, args);
    case "restore":
      return cmdRestore(state, args);
    case "rm":
      return cmdRm(state, args);
    case "commit":
      return cmdCommit(state, args);
    case "branch":
      return cmdBranch(state, args);
    case "switch":
      return cmdSwitch(state, args);
    case "checkout":
      return cmdCheckout(state, args);
    case "tag":
      return cmdTag(state, args);
    case "merge":
      return cmdMerge(state, parsed);
    case "rebase":
      return cmdRebase(state, parsed);
    case "cherry-pick":
      return cmdCherryPick(state, parsed);
    case "revert":
      return cmdRevert(state, parsed);
    case "reset":
      return cmdReset(state, parsed);
    case "stash":
      return cmdStash(state, parsed);
    case "reflog":
      return cmdReflog(state, parsed);
    case "bisect":
      return cmdBisect(state, parsed);
    case "worktree":
      return cmdWorktree(state, parsed);
    case "clean":
      return cmdClean(state, parsed);
    case "check-ignore":
      return cmdCheckIgnore(state, parsed);
    case "submodule":
      return cmdSubmodule(state, parsed);
    case "gc":
      return cmdGc(state, parsed);
    case "fsck":
      return cmdFsck(state, parsed);
    case "remote":
      return cmdRemote(state, parsed);
    case "fetch":
      return cmdFetch(state, parsed);
    case "pull":
      return cmdPull(state, parsed);
    case "push":
      return cmdPush(state, parsed);
    default:
      return fail(
        state,
        `git: '${subcommand}' is not a supported command. Run 'help' to see available commands.`,
      );
  }
}

function dispatchShellCommand(
  state: GitRepoState,
  parsed: ReturnType<typeof parseCommand>,
): GitCommandResult {
  switch (parsed.program) {
    case "ls":
      return cmdShellLs(state, parsed);
    case "cat":
      return cmdShellCat(state, parsed);
    case "echo":
      return cmdShellEcho(state, parsed);
    case "touch":
      return cmdShellTouch(state, parsed);
    case "rm":
      return cmdShellRm(state, parsed);
    case "clear":
      return cmdShellClear(state);
    case "help":
      return cmdShellHelp(state);
    default:
      return fail(
        state,
        `command not found: ${parsed.program}. Run 'help' to see supported Git and shell commands.`,
      );
  }
}

/**
 * Pure immutable command dispatcher for the in-browser Git engine.
 * Records every non-empty command in `nextState.commandLog`.
 */
export function executeCommand(
  state: GitRepoState,
  rawInput: string,
): GitCommandResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return ok(state, "");
  }

  const parsed = parseCommand(trimmed);
  const result =
    parsed.program === "git"
      ? dispatchGitCommand(state, parsed)
      : dispatchShellCommand(state, parsed);

  return {
    ...result,
    nextState: {
      ...result.nextState,
      commandLog: appendCommandLog(result.nextState, trimmed),
    },
  };
}
