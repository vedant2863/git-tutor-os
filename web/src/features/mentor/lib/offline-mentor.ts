import type { GitRepoState } from "../../git-engine/types.ts";
import type { GitLabDefinition } from "../../labs/types.ts";
import type { HintKind, HintLevel } from "../types.ts";

export interface MentorMessage {
  readonly id: string;
  readonly role: "user" | "mentor";
  readonly text: string;
  readonly hintLevel?: HintLevel;
  readonly suggestedCommand?: string;
  readonly highlightRef?: string;
  readonly timestamp: number;
}

export interface MentorReply {
  readonly text: string;
  readonly nextLevel: HintLevel;
  readonly hintKind?: HintKind;
  readonly suggestedCommand?: string;
  readonly highlightRef?: string;
  readonly refusedSpoiler?: boolean;
}

const BEGGING_RE =
  /\b(full solution|all commands|just tell me|give me the answer|solve it for me|exact steps|spoiler)\b/i;

const LEVEL_TO_KIND: Readonly<Record<HintLevel, HintKind>> = {
  1: "guiding_question",
  2: "concept_name",
  3: "workflow_idea",
  4: "single_command",
};

function hintTextForLevel(lab: GitLabDefinition, level: HintLevel): string {
  if (level === 1) return lab.hintLadder.guidingQuestion;
  if (level === 2) return `Concept: ${lab.hintLadder.conceptName}.`;
  if (level === 3) return `Workflow idea: ${lab.hintLadder.workflowIdea}`;
  return `Try this single command (press Tab in the terminal to accept): ${lab.hintLadder.singleCommand}`;
}

/**
 * Climb Ducky's strict 4-step hint ladder one step at a time.
 * Only sets `suggestedCommand` at level 4.
 */
export function getNextHint(
  lab: GitLabDefinition,
  currentLevel: HintLevel,
  state: GitRepoState,
): MentorReply {
  const kind = LEVEL_TO_KIND[currentLevel];
  const nextLevel = (currentLevel < 4 ? currentLevel + 1 : 4) as HintLevel;
  const highlightRef = state.refs.headCommit ?? state.refs.headBranch ?? undefined;

  if (currentLevel === 4) {
    return {
      text: hintTextForLevel(lab, 4),
      nextLevel: 4,
      hintKind: kind,
      suggestedCommand: lab.hintLadder.singleCommand,
      highlightRef,
    };
  }

  return {
    text: hintTextForLevel(lab, currentLevel),
    nextLevel,
    hintKind: kind,
    highlightRef,
  };
}

/** Summarize the current repository state without spoiling lab commands. */
export function explainRepoState(state: GitRepoState): string {
  if (!state.initialized) {
    return "This folder is not a Git repository yet — there is no history or branch pointer to inspect.";
  }

  const headDesc = state.refs.detached
    ? `HEAD is detached at ${state.refs.headCommit?.slice(0, 7) ?? "no commit"}`
    : `HEAD points to branch '${state.refs.headBranch ?? state.config.defaultBranch}'`;

  if (state.conflict) {
    const files = state.conflictFiles.join(", ") || "none remaining";
    return `${headDesc}. You are paused mid-${state.conflict.operation} with conflicted file(s): ${files}.`;
  }

  if (state.bisect?.active) {
    return `${headDesc}. A bisect session is active (${state.bisect.candidates.length} candidate commit(s)).`;
  }

  const commitCount = Object.keys(state.commits).length;
  const branchCount = Object.keys(state.refs.branches).length;
  return `${headDesc}. Repository has ${commitCount} commit(s) across ${branchCount} local branch(es).`;
}

/**
 * Offline Ducky mentor response engine — never dumps the full solution,
 * climbs one step at a time, and reacts to live repo conflicts.
 */
export function respondOffline(
  lab: GitLabDefinition,
  currentLevel: HintLevel,
  state: GitRepoState,
  userMessage: string,
): MentorReply {
  const trimmed = userMessage.trim();
  const highlightRef = state.refs.headCommit ?? state.refs.headBranch ?? undefined;

  if (BEGGING_RE.test(trimmed)) {
    const hint = getNextHint(lab, currentLevel, state);
    return {
      ...hint,
      refusedSpoiler: true,
      text: `I won't dump the full solution — that skips the best part of learning Git. Here's one step forward instead: ${hint.text}`,
    };
  }

  if (/\b(state|graph|where am i|explain|status)\b/i.test(trimmed)) {
    return {
      text: explainRepoState(state),
      nextLevel: currentLevel,
      highlightRef,
    };
  }

  if (state.conflictFiles.length > 0 && /\b(conflict|marker|stuck|rebase|merge)\b/i.test(trimmed)) {
    const firstFile = state.conflictFiles[0];
    return {
      text: `You have unresolved conflict markers in '${firstFile}'. Open it in the Conflict Editor, decide what to keep, save, then ask for a hint if you want the next command.`,
      nextLevel: currentLevel,
      highlightRef,
    };
  }

  return getNextHint(lab, currentLevel, state);
}
