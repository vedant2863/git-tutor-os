export type {
  HintKind,
  HintLevel,
  MentorConnectionState,
  MentorHintStep,
  MentorMode,
  MentorRpcTool,
} from "./types.ts";

export {
  explainRepoState,
  getNextHint,
  respondOffline,
  type MentorMessage,
  type MentorReply,
} from "./lib/offline-mentor.ts";
export {
  dispatchMentorRpc,
  type MentorRpcHandlers,
  type MentorRpcPayloads,
  type MentorRpcResult,
} from "./lib/rpc-contracts.ts";
export { MentorPanel, type MentorPanelProps } from "./components/MentorPanel.tsx";
