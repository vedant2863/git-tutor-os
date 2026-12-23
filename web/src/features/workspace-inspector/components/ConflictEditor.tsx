"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, FileCode2, Save } from "lucide-react";
import {
  parseConflictBlocks,
  resolveConflictBlock,
  type ConflictChoice,
} from "../lib/conflicts.ts";

export interface ConflictEditorProps {
  readonly path: string | null;
  readonly content: string;
  readonly onSave: (path: string, nextContent: string) => void;
  readonly className?: string;
}

/**
 * Inline file editor with visual Git conflict-marker resolution blocks.
 */
export function ConflictEditor({
  path,
  content,
  onSave,
  className = "",
}: ConflictEditorProps) {
  const [draft, setDraft] = useState(content);
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    setDraft(content);
    setSavedFlag(false);
  }, [path, content]);

  const blocks = useMemo(
    () => (path ? parseConflictBlocks(path, draft) : []),
    [path, draft],
  );

  function handleResolve(blockIndex: number, choice: ConflictChoice) {
    const block = blocks[blockIndex];
    if (!block) return;
    setDraft(resolveConflictBlock(draft, block, choice));
    setSavedFlag(false);
  }

  function handleSave() {
    if (!path) return;
    onSave(path, draft);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1400);
  }

  return (
    <section
      aria-label="File and conflict editor"
      className={`flex flex-col rounded-lg border border-border-subtle bg-surface ${className}`}
    >
      <header className="flex items-center justify-between gap-2 border-b border-border-subtle px-4 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <FileCode2 className="h-4 w-4 shrink-0 text-cobalt-400" aria-hidden="true" />
          <h2 className="truncate font-mono text-xs font-medium text-ink-primary">
            {path ?? "No file selected"}
          </h2>
          {blocks.length > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded border border-rose-400/50 bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] text-rose-300 tabular-nums">
              <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
              {blocks.length} conflict{blocks.length === 1 ? "" : "s"}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={!path}
          onClick={handleSave}
          className="inline-flex shrink-0 items-center gap-1 rounded border border-border-subtle bg-surface-raised px-2.5 py-1 text-[11px] font-medium text-ink-primary transition-colors hover:border-emerald-400/60 hover:text-emerald-300 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
        >
          {savedFlag ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              Saved
            </>
          ) : (
            <>
              <Save className="h-3 w-3" aria-hidden="true" />
              Save
            </>
          )}
        </button>
      </header>

      {!path ? (
        <div className="px-4 py-8 text-center text-xs text-ink-muted">
          Click any file in the 3-Zone Inspector to edit it or resolve conflict markers.
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3">
          {blocks.length > 0 && (
            <div className="flex flex-col gap-2">
              {blocks.map((block, idx) => (
                <div
                  key={block.id}
                  className="rounded-md border border-rose-400/40 bg-canvas p-2.5 text-xs"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-rose-300">
                      Conflict {idx + 1}: {block.oursLabel} vs {block.theirsLabel}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => handleResolve(idx, "current")}
                        className="rounded border border-cobalt-400/50 bg-cobalt-500/15 px-2 py-0.5 text-[10px] font-medium text-cobalt-300 hover:bg-cobalt-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
                      >
                        Accept Current
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolve(idx, "incoming")}
                        className="rounded border border-emerald-400/50 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300 hover:bg-emerald-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
                      >
                        Accept Incoming
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolve(idx, "both")}
                        className="rounded border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300 hover:bg-amber-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
                      >
                        Accept Both
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    <pre className="overflow-x-auto rounded border border-cobalt-400/30 bg-cobalt-500/5 p-2 font-mono text-[11px] text-ink-primary">
                      {block.currentContent || "(empty)"}
                    </pre>
                    <pre className="overflow-x-auto rounded border border-emerald-400/30 bg-emerald-500/5 p-2 font-mono text-[11px] text-ink-primary">
                      {block.incomingContent || "(empty)"}
                    </pre>
                  </div>
                </div>
              ))}
            </div>
          )}

          <textarea
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setSavedFlag(false);
            }}
            spellCheck={false}
            aria-label={`Editor for ${path}`}
            className="min-h-[140px] w-full flex-1 resize-none rounded-md border border-border-subtle bg-canvas p-3 font-mono text-xs leading-relaxed text-ink-primary focus:border-cobalt-400/60 focus:outline-none focus:ring-2 focus:ring-cobalt-400/30"
          />
        </div>
      )}
    </section>
  );
}
