export type {
  ConflictBlock,
  FileChangeStatus,
  RepoZone,
  WorkspaceInspectorState,
  ZoneFileEntry,
} from "./types.ts";

export {
  parseConflictBlocks,
  resolveAllConflicts,
  resolveConflictBlock,
  type ConflictChoice,
  type ParsedConflictBlock,
} from "./lib/conflicts.ts";
export { classifyRepoZones, type RepoZoneSummary } from "./lib/zones.ts";
export {
  ThreeZonePanel,
  type ThreeZonePanelProps,
} from "./components/ThreeZonePanel.tsx";
export {
  ConflictEditor,
  type ConflictEditorProps,
} from "./components/ConflictEditor.tsx";
