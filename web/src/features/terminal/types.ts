export type TerminalLineKind = "command" | "stdout" | "stderr" | "system";

export interface TerminalEntry {
  readonly id: string;
  readonly kind: TerminalLineKind;
  readonly text: string;
  readonly timestamp: number;
}

export interface CommandSuggestion {
  readonly command: string;
  readonly ghostSuffix: string;
  readonly description: string;
}

export interface TerminalSessionState {
  readonly entries: readonly TerminalEntry[];
  readonly input: string;
  readonly history: readonly string[];
  readonly historyIndex: number;
  readonly activeSuggestion: CommandSuggestion | null;
}
