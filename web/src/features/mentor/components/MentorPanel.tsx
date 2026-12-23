"use client";

import { useState } from "react";
import {
  Lightbulb,
  MessageSquare,
  MicOff,
  PlayCircle,
  Send,
  Sparkles,
} from "lucide-react";
import type { MentorMessage } from "../lib/offline-mentor.ts";
import type { HintLevel } from "../types.ts";

export interface MentorPanelProps {
  readonly messages: readonly MentorMessage[];
  readonly currentHintLevel: HintLevel;
  readonly voiceAvailable?: boolean;
  readonly onSendMessage: (message: string) => void;
  readonly onRequestHint: () => void;
  readonly onExplainState: () => void;
  readonly onRunChecks: () => void;
  readonly className?: string;
}

const HINT_LABELS: readonly string[] = [
  "Question",
  "Concept",
  "Workflow",
  "1 Command",
];

/**
 * Ducky mentor panel with offline 4-step hint ladder (ready for LiveKit voice upgrade).
 */
export function MentorPanel({
  messages,
  currentHintLevel,
  voiceAvailable = false,
  onSendMessage,
  onRequestHint,
  onExplainState,
  onRunChecks,
  className = "",
}: MentorPanelProps) {
  const [draft, setDraft] = useState("");

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft("");
  }

  return (
    <section
      aria-label="Ducky Git mentor"
      className={`flex flex-col rounded-lg border border-border-subtle bg-surface ${className}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-4 py-2.5">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <h2 className="text-sm font-medium text-ink-primary">Ducky Mentor</h2>
          <span className="inline-flex items-center gap-1 rounded border border-border-strong bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
            <MicOff className="h-2.5 w-2.5" aria-hidden="true" />
            {voiceAvailable ? "Voice ready" : "Offline mode"}
          </span>
        </div>

        <div className="flex items-center gap-1" aria-label={`Hint ladder step ${currentHintLevel} of 4`}>
          {HINT_LABELS.map((label, idx) => {
            const step = (idx + 1) as HintLevel;
            const reached = step <= currentHintLevel;
            return (
              <span
                key={label}
                title={`Step ${step}: ${label}`}
                className={`rounded border px-1.5 py-0.5 font-mono text-[9px] tabular-nums ${
                  reached
                    ? "border-amber-400/60 bg-amber-500/15 text-amber-300"
                    : "border-border-subtle bg-canvas text-ink-muted"
                }`}
              >
                {step}
              </span>
            );
          })}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-border-subtle bg-canvas/50 px-3 py-2">
        <button
          type="button"
          onClick={onRequestHint}
          className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
        >
          <Lightbulb className="h-3 w-3" aria-hidden="true" />
          Next Hint
        </button>
        <button
          type="button"
          onClick={onExplainState}
          className="inline-flex items-center gap-1 rounded border border-border-subtle bg-surface-raised px-2 py-1 text-[11px] text-ink-secondary hover:border-border-strong hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
        >
          <Sparkles className="h-3 w-3 text-cobalt-400" aria-hidden="true" />
          Explain State
        </button>
        <button
          type="button"
          onClick={onRunChecks}
          className="inline-flex items-center gap-1 rounded border border-emerald-400/40 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-300 hover:bg-emerald-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
        >
          <PlayCircle className="h-3 w-3" aria-hidden="true" />
          Run Checks
        </button>
      </div>

      <div className="max-h-[180px] flex-1 space-y-2 overflow-y-auto px-4 py-3 text-xs">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-md border px-2.5 py-2 leading-relaxed ${
              msg.role === "mentor"
                ? "border-amber-400/30 bg-amber-500/5 text-ink-primary"
                : "border-cobalt-400/30 bg-cobalt-500/10 text-ink-primary"
            }`}
          >
            <div className="mb-0.5 flex items-center justify-between text-[10px] text-ink-muted">
              <span className="font-medium">
                {msg.role === "mentor" ? "Ducky" : "You"}
              </span>
              {msg.hintLevel && (
                <span className="font-mono tabular-nums">
                  Hint {msg.hintLevel}/4
                </span>
              )}
            </div>
            <p>{msg.text}</p>
            {msg.suggestedCommand && (
              <code className="mt-1.5 inline-block rounded border border-border-strong bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-emerald-300">
                {msg.suggestedCommand}
              </code>
            )}
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-border-subtle px-3 py-2"
      >
        <input
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ask Ducky about Git state or request a nudge..."
          aria-label="Message Ducky mentor"
          className="min-w-0 flex-1 rounded-md border border-border-subtle bg-canvas px-2.5 py-1.5 text-xs text-ink-primary placeholder:text-ink-muted focus:border-cobalt-400/60 focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Send message to Ducky"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border-subtle bg-surface-raised text-ink-secondary hover:border-cobalt-400/60 hover:text-cobalt-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}
