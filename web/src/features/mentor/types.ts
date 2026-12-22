export type MentorMode = "offline" | "voice";

export type HintLevel = 1 | 2 | 3 | 4;

export type HintKind =
  | "guiding_question"
  | "concept_name"
  | "workflow_idea"
  | "single_command";

export interface MentorHintStep {
  readonly level: HintLevel;
  readonly kind: HintKind;
  readonly text: string;
}

export interface MentorConnectionState {
  readonly mode: MentorMode;
  readonly connected: boolean;
  readonly currentHintLevel: HintLevel;
  readonly voiceAvailable: boolean;
}

export type MentorRpcTool =
  | "highlight_commit"
  | "suggest_command"
  | "run_checks"
  | "open_lab";
