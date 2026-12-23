import type { MentorRpcTool } from "../types.ts";

export interface MentorRpcPayloads {
  readonly highlight_commit: { readonly ref: string };
  readonly suggest_command: { readonly command: string; readonly description: string };
  readonly run_checks: Record<string, never>;
  readonly open_lab: { readonly labId: string };
}

export interface MentorRpcHandlers {
  readonly onHighlightCommit: (ref: string) => void;
  readonly onSuggestCommand: (command: string, description: string) => void;
  readonly onRunChecks: () => void;
  readonly onOpenLab: (labId: string) => void;
}

export type MentorRpcResult =
  | { readonly ok: true; readonly tool: MentorRpcTool }
  | { readonly ok: false; readonly error: string };

/**
 * Shared RPC dispatcher matching `agent/src/ducky_agent/tools/contracts.py`.
 * Used identically by Offline Mentor and LiveKit voice data channels.
 */
export function dispatchMentorRpc(
  tool: string,
  payload: unknown,
  handlers: MentorRpcHandlers,
): MentorRpcResult {
  if (tool === "highlight_commit") {
    const ref =
      payload && typeof payload === "object" && "ref" in payload
        ? (payload as { ref?: unknown }).ref
        : undefined;
    if (typeof ref !== "string" || !ref.trim()) {
      return { ok: false, error: "highlight_commit requires a non-empty 'ref' string." };
    }
    handlers.onHighlightCommit(ref.trim());
    return { ok: true, tool: "highlight_commit" };
  }

  if (tool === "suggest_command") {
    const obj = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
    if (typeof obj.command !== "string" || !obj.command.trim()) {
      return { ok: false, error: "suggest_command requires a non-empty 'command' string." };
    }
    const description =
      typeof obj.description === "string" && obj.description.trim()
        ? obj.description.trim()
        : "Suggested next Git command";
    handlers.onSuggestCommand(obj.command.trim(), description);
    return { ok: true, tool: "suggest_command" };
  }

  if (tool === "run_checks") {
    handlers.onRunChecks();
    return { ok: true, tool: "run_checks" };
  }

  if (tool === "open_lab") {
    const labId =
      payload && typeof payload === "object" && "labId" in payload
        ? (payload as { labId?: unknown }).labId
        : undefined;
    if (typeof labId !== "string" || !labId.trim()) {
      return { ok: false, error: "open_lab requires a non-empty 'labId' string." };
    }
    handlers.onOpenLab(labId.trim());
    return { ok: true, tool: "open_lab" };
  }

  return { ok: false, error: `Unknown mentor RPC tool: '${tool}'.` };
}
