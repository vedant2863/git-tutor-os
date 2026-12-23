export type {
  LabProgressRecord,
  ProgressSnapshot,
  StreakState,
} from "./types.ts";

export {
  createEmptyProgress,
  deserializeProgress,
  getCompletedLabIds,
  recordAttempt,
  recordLabCompletion,
  serializeProgress,
} from "./lib/store.ts";
export { loadBrowserProgress, saveBrowserProgress } from "./lib/browser.ts";
