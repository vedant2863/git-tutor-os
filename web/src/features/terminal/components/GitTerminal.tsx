"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CornerDownLeft, Sparkles, TerminalSquare, Trash2 } from "lucide-react";
import type { GitRepoState } from "@/features/git-engine";
import { formatPrompt, getGhostSuffix } from "../lib/prompt.ts";
import type { CommandSuggestion, TerminalEntry } from "../types.ts";

export interface GitTerminalProps {
  readonly state: GitRepoState;
  readonly entries: readonly TerminalEntry[];
  readonly history: readonly string[];
  readonly suggestion?: CommandSuggestion | null;
  readonly onRunCommand: (command: string) => void;
  readonly onClear?: () => void;
  readonly onAcceptSuggestion?: (command: string) => void;
  readonly className?: string;
}

/**
 * Interactive in-browser Git terminal with command history (Up/Down),
 * Ctrl+L clear, and single-command ghost-text completion (Tab to accept).
 */
export function GitTerminal({
  state,
  entries,
  history,
  suggestion = null,
  onRunCommand,
  onClear,
  onAcceptSuggestion,
  className = "",
}: GitTerminalProps) {
  const [input, setInput] = useState("");
  const [historyIdx, setHistoryIdx] = useState<number>(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const prompt = useMemo(() => formatPrompt(state), [state]);
  const ghostSuffix = useMemo(
    () => getGhostSuffix(input, suggestion?.command ?? null),
    [input, suggestion],
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [entries.length]);

  function submitCurrent() {
    const trimmed = input.trim();
    if (!trimmed) return;
    if (trimmed === "clear") {
      onClear?.();
      setInput("");
      setHistoryIdx(-1);
      return;
    }
    onRunCommand(trimmed);
    setInput("");
    setHistoryIdx(-1);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Tab" && suggestion && ghostSuffix) {
      event.preventDefault();
      setInput(suggestion.command);
      onAcceptSuggestion?.(suggestion.command);
      return;
    }

    if (event.key === "l" && event.ctrlKey) {
      event.preventDefault();
      onClear?.();
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      submitCurrent();
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (history.length === 0) return;
      const nextIdx =
        historyIdx === -1 ? history.length - 1 : Math.max(0, historyIdx - 1);
      setHistoryIdx(nextIdx);
      setInput(history[nextIdx]);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (historyIdx === -1) return;
      const nextIdx = historyIdx + 1;
      if (nextIdx >= history.length) {
        setHistoryIdx(-1);
        setInput("");
      } else {
        setHistoryIdx(nextIdx);
        setInput(history[nextIdx]);
      }
    }
  }

  return (
    <section
      aria-label="Git terminal"
      onClick={() => inputRef.current?.focus()}
      className={`flex flex-col rounded-lg border border-border-subtle bg-canvas ${className}`}
    >
      <header className="flex items-center justify-between gap-2 border-b border-border-subtle bg-surface px-4 py-2">
        <div className="flex items-center gap-2">
          <TerminalSquare className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          <h2 className="text-sm font-medium text-ink-primary">Terminal</h2>
          {prompt.modeLabel && (
            <span className="rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber-300">
              {prompt.modeLabel}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onClear?.();
          }}
          className="inline-flex items-center gap-1 rounded border border-border-subtle bg-surface-raised px-2 py-0.5 text-[11px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
        >
          <Trash2 className="h-3 w-3" aria-hidden="true" />
          Clear
        </button>
      </header>

      <div className="flex-1 space-y-1.5 overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed">
        {entries.length === 0 ? (
          <p className="text-ink-muted">
            Type <code className="text-ink-secondary">help</code> to list supported Git and shell commands.
          </p>
        ) : (
          entries.map((entry) => (
            <pre
              key={entry.id}
              className={`whitespace-pre-wrap break-words font-mono ${
                entry.kind === "command"
                  ? "text-cobalt-300"
                  : entry.kind === "stderr"
                    ? "text-rose-300"
                    : entry.kind === "system"
                      ? "text-amber-300"
                      : "text-ink-secondary"
              }`}
            >
              {entry.text}
            </pre>
          ))
        )}
        <div ref={endRef} />
      </div>

      {suggestion && (
        <div className="flex items-center justify-between gap-2 border-t border-border-subtle bg-surface px-4 py-1.5 text-[11px]">
          <span className="flex items-center gap-1.5 text-ink-secondary">
            <Sparkles className="h-3 w-3 text-amber-400" aria-hidden="true" />
            <span>{suggestion.description}</span>
          </span>
          <span className="shrink-0 font-mono text-ink-muted">
            Press <kbd className="rounded border border-border-strong bg-surface-raised px-1 text-ink-primary">Tab</kbd>
          </span>
        </div>
      )}

      <div className="flex items-center gap-2 border-t border-border-subtle bg-surface px-4 py-2.5 font-mono text-xs">
        <span className="shrink-0 select-none text-emerald-400">
          {prompt.text}
        </span>

        <div className="relative flex min-w-0 flex-1 items-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre"
          >
            <span className="text-transparent">{input}</span>
            {ghostSuffix && (
              <span className="text-ink-muted/80">{ghostSuffix}</span>
            )}
          </div>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              setHistoryIdx(-1);
            }}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoComplete="off"
            aria-label="Git command input"
            placeholder={suggestion ? undefined : "git status"}
            className="relative z-10 w-full bg-transparent text-ink-primary placeholder:text-ink-muted focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            submitCurrent();
          }}
          aria-label="Run command"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-border-subtle bg-surface-raised text-ink-secondary transition-colors hover:border-cobalt-400/60 hover:text-cobalt-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
        >
          <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
