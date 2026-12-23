export type {
  CommandSuggestion,
  TerminalEntry,
  TerminalLineKind,
  TerminalSessionState,
} from "./types.ts";

export { formatPrompt, getGhostSuffix, type PromptDescriptor } from "./lib/prompt.ts";
export { GitTerminal, type GitTerminalProps } from "./components/GitTerminal.tsx";
