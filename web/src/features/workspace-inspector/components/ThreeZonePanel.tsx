"use client";

import { useMemo } from "react";
import {
  AlertTriangle,
  Archive,
  FileCode2,
  FolderGit2,
  Layers,
  Plus,
} from "lucide-react";
import type { GitRepoState } from "@/features/git-engine";
import { classifyRepoZones } from "../lib/zones.ts";
import type { FileChangeStatus, ZoneFileEntry } from "../types.ts";

export interface ThreeZonePanelProps {
  readonly state: GitRepoState;
  readonly selectedPath?: string | null;
  readonly onSelectFile?: (path: string) => void;
  readonly onQuickStage?: (path: string) => void;
  readonly className?: string;
}

const STATUS_BADGE: Readonly<Record<FileChangeStatus, string>> = {
  conflict: "border-rose-400/50 bg-rose-500/15 text-rose-300",
  modified: "border-amber-400/50 bg-amber-500/10 text-amber-300",
  untracked: "border-emerald-400/50 bg-emerald-500/10 text-emerald-300",
  staged: "border-cobalt-400/50 bg-cobalt-500/10 text-cobalt-300",
  deleted: "border-rose-400/40 bg-rose-500/10 text-rose-300",
};

function ZoneSection({
  title,
  emptyText,
  files,
  selectedPath,
  onSelectFile,
  onQuickStage,
  showStageButton = false,
}: {
  readonly title: string;
  readonly emptyText: string;
  readonly files: readonly ZoneFileEntry[];
  readonly selectedPath?: string | null;
  readonly onSelectFile?: (path: string) => void;
  readonly onQuickStage?: (path: string) => void;
  readonly showStageButton?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-medium text-ink-muted">{title}</h3>
        <span className="font-mono text-[11px] text-ink-muted tabular-nums">
          {files.length}
        </span>
      </div>
      {files.length === 0 ? (
        <p className="rounded border border-dashed border-border-subtle px-2.5 py-2 text-[11px] text-ink-muted">
          {emptyText}
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {files.map((entry) => {
            const isSelected = selectedPath === entry.path;
            return (
              <li key={`${entry.zone}-${entry.path}`} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSelectFile?.(entry.path)}
                  className={`flex min-w-0 flex-1 items-center gap-2 rounded border px-2 py-1 text-left font-mono text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400 ${
                    isSelected
                      ? "border-cobalt-400/60 bg-surface-raised text-ink-primary"
                      : "border-border-subtle bg-canvas text-ink-secondary hover:border-border-strong hover:text-ink-primary"
                  }`}
                >
                  {entry.status === "conflict" ? (
                    <AlertTriangle className="h-3 w-3 shrink-0 text-rose-400" aria-hidden="true" />
                  ) : (
                    <FileCode2 className="h-3 w-3 shrink-0 text-ink-muted" aria-hidden="true" />
                  )}
                  <span className="min-w-0 truncate">{entry.path}</span>
                  <span
                    className={`ml-auto shrink-0 rounded border px-1 py-0.5 text-[9px] uppercase ${STATUS_BADGE[entry.status]}`}
                  >
                    {entry.status}
                  </span>
                </button>
                {showStageButton && onQuickStage && entry.status !== "conflict" && (
                  <button
                    type="button"
                    title={`Stage ${entry.path}`}
                    aria-label={`Stage ${entry.path}`}
                    onClick={() => onQuickStage(entry.path)}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-border-subtle bg-surface-raised text-ink-secondary hover:border-emerald-400/60 hover:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * Three-zone Working Directory / Staging Index / HEAD inspector + linked worktrees.
 */
export function ThreeZonePanel({
  state,
  selectedPath = null,
  onSelectFile,
  onQuickStage,
  className = "",
}: ThreeZonePanelProps) {
  const zones = useMemo(() => classifyRepoZones(state), [state]);

  return (
    <section
      aria-label="Three-zone repository inspector"
      className={`flex flex-col rounded-lg border border-border-subtle bg-surface ${className}`}
    >
      <header className="flex items-center justify-between gap-2 border-b border-border-subtle px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-cobalt-400" aria-hidden="true" />
          <h2 className="text-sm font-medium text-ink-primary">3-Zone Inspector</h2>
        </div>
        {state.stash.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300 tabular-nums">
            <Archive className="h-2.5 w-2.5" aria-hidden="true" />
            stash: {state.stash.length}
          </span>
        )}
      </header>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
        <ZoneSection
          title="Working Directory"
          emptyText="Clean working tree"
          files={zones.workingDir}
          selectedPath={selectedPath}
          onSelectFile={onSelectFile}
          onQuickStage={onQuickStage}
          showStageButton
        />

        <ZoneSection
          title="Staging Index"
          emptyText="Nothing staged for commit"
          files={zones.staging}
          selectedPath={selectedPath}
          onSelectFile={onSelectFile}
        />

        <ZoneSection
          title="HEAD Snapshot"
          emptyText="No committed files yet"
          files={zones.head}
          selectedPath={selectedPath}
          onSelectFile={onSelectFile}
        />

        {state.worktrees.length > 1 && (
          <div className="flex flex-col gap-1.5 border-t border-border-subtle pt-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
                <FolderGit2 className="h-3.5 w-3.5" aria-hidden="true" />
                Worktrees
              </h3>
              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                {state.worktrees.length}
              </span>
            </div>
            <ul className="flex flex-col gap-1">
              {state.worktrees.map((wt) => (
                <li
                  key={wt.path}
                  className="flex items-center justify-between gap-2 rounded border border-border-subtle bg-canvas px-2 py-1 font-mono text-[11px]"
                >
                  <span className="truncate text-ink-secondary">{wt.path}</span>
                  <span className="shrink-0 text-[10px] text-ink-muted">
                    {wt.prunable
                      ? "prunable"
                      : wt.detached
                        ? "detached"
                        : wt.branch ?? "none"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
