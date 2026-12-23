"use client";

import { useMemo } from "react";
import {
  AlertTriangle,
  Bookmark,
  FolderGit2,
  GitBranch,
  GitCommitHorizontal,
  GitMerge,
  Globe,
  Tag,
} from "lucide-react";
import type { CommitHash, GitRepoState } from "@/features/git-engine";
import { layoutCommitGraph } from "../lib/layout.ts";
import type { DagNodeLayout } from "../types.ts";

export interface CommitGraphProps {
  readonly state: GitRepoState;
  readonly selectedCommit?: CommitHash | null;
  readonly highlightedRef?: string | null;
  readonly showOrphans?: boolean;
  readonly onSelectCommit?: (hash: CommitHash) => void;
  readonly className?: string;
}

const NODE_RADIUS = 7;

function RefBadges({ node }: { readonly node: DagNodeLayout }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {node.isHead && (
        <span
          className={
            node.isDetachedHead
              ? "inline-flex items-center gap-1 rounded border border-amber-400/60 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber-300"
              : "inline-flex items-center gap-1 rounded border border-cobalt-400/60 bg-cobalt-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-cobalt-300"
          }
        >
          <GitCommitHorizontal className="h-2.5 w-2.5" aria-hidden="true" />
          {node.isDetachedHead ? "HEAD (detached)" : "HEAD"}
        </span>
      )}

      {node.branches.map((branch) => (
        <span
          key={`br-${branch}`}
          className="inline-flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300"
        >
          <GitBranch className="h-2.5 w-2.5" aria-hidden="true" />
          {branch}
        </span>
      ))}

      {node.remoteBranches.map((remote) => (
        <span
          key={`rem-${remote}`}
          className="inline-flex items-center gap-1 rounded border border-dashed border-cyan-400/50 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300"
        >
          <Globe className="h-2.5 w-2.5" aria-hidden="true" />
          {remote}
        </span>
      ))}

      {node.tags.map((tag) => (
        <span
          key={`tag-${tag.name}`}
          title={tag.annotated ? tag.message ?? "Annotated tag" : "Lightweight tag"}
          className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300"
        >
          {tag.annotated ? (
            <Bookmark className="h-2.5 w-2.5 fill-amber-300" aria-hidden="true" />
          ) : (
            <Tag className="h-2.5 w-2.5" aria-hidden="true" />
          )}
          {tag.name}
        </span>
      ))}

      {node.worktrees.map((wt) => (
        <span
          key={`wt-${wt}`}
          className="inline-flex items-center gap-1 rounded border border-border-strong bg-surface-raised px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary"
        >
          <FolderGit2 className="h-2.5 w-2.5" aria-hidden="true" />
          {wt}
        </span>
      ))}

      {node.isBisectCurrent && (
        <span className="inline-flex items-center rounded border border-amber-400/60 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
          bisect:current
        </span>
      )}
      {node.isBisectBad && (
        <span className="inline-flex items-center rounded border border-rose-400/60 bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">
          bisect:bad
        </span>
      )}
      {node.isBisectGood && (
        <span className="inline-flex items-center rounded border border-emerald-400/60 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
          bisect:good
        </span>
      )}
      {node.isOrphan && (
        <span className="inline-flex items-center rounded border border-dashed border-border-strong bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
          reflog-only
        </span>
      )}
    </div>
  );
}

/**
 * Interactive SVG commit DAG visualizer driven directly by `GitRepoState`.
 */
export function CommitGraph({
  state,
  selectedCommit = null,
  highlightedRef = null,
  showOrphans = true,
  onSelectCommit,
  className = "",
}: CommitGraphProps) {
  const layout = useMemo(
    () => layoutCommitGraph(state, { highlightedRef, showOrphans }),
    [state, highlightedRef, showOrphans],
  );

  const labelOffset = Math.max(76, 36 + layout.laneCount * 44);

  return (
    <section
      aria-label="Commit graph"
      className={`flex flex-col rounded-lg border border-border-subtle bg-surface ${className}`}
    >
      <header className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-2.5">
        <div className="flex items-center gap-2">
          <GitMerge className="h-4 w-4 text-cobalt-400" aria-hidden="true" />
          <h2 className="text-sm font-medium text-ink-primary">Commit Graph</h2>
          <span className="rounded border border-border-subtle bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary tabular-nums">
            {layout.nodes.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {layout.orphanCount > 0 && (
            <span className="rounded border border-dashed border-border-strong bg-canvas px-2 py-0.5 font-mono text-[11px] text-ink-muted tabular-nums">
              {layout.orphanCount} orphan{layout.orphanCount === 1 ? "" : "s"}
            </span>
          )}
          {state.conflict && (
            <span className="inline-flex items-center gap-1 rounded border border-rose-400/60 bg-rose-500/15 px-2 py-0.5 font-mono text-[11px] text-rose-300">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              {state.conflict.operation} conflict ({state.conflictFiles.length})
            </span>
          )}
        </div>
      </header>

      {layout.nodes.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
          <GitCommitHorizontal
            className="h-6 w-6 text-ink-muted"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-ink-primary">No commits yet</p>
          <p className="max-w-sm text-xs text-ink-muted">
            Stage files with <code className="font-mono text-ink-secondary">git add</code> and run{" "}
            <code className="font-mono text-ink-secondary">git commit</code> to see the DAG take shape.
          </p>
        </div>
      ) : (
        <div className="relative overflow-auto">
          <div
            className="relative"
            style={{
              minWidth: Math.max(460, labelOffset + 320),
              height: layout.height,
            }}
          >
            <svg
              width={layout.width}
              height={layout.height}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              className="pointer-events-none block"
              aria-hidden="true"
            >
              {layout.edges.map((edge) => (
                <path
                  key={edge.id}
                  d={edge.path}
                  fill="none"
                  stroke={edge.color}
                  strokeWidth={edge.isMerge ? 2 : 2.25}
                  strokeOpacity={edge.isDashed ? 0.5 : 0.85}
                  strokeDasharray={edge.isDashed ? "4 4" : undefined}
                />
              ))}

              {layout.nodes.map((node) => {
                const isSelected = selectedCommit === node.hash;
                return (
                  <g key={node.hash}>
                    {node.isHighlighted && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={NODE_RADIUS + 8}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth={2}
                        className="motion-safe:animate-ping"
                        style={{ transformOrigin: `${node.x}px ${node.y}px` }}
                      />
                    )}
                    {isSelected && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={NODE_RADIUS + 4}
                        fill="none"
                        stroke="#60a5fa"
                        strokeWidth={1.75}
                      />
                    )}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={NODE_RADIUS}
                      fill={node.isOrphan ? "#0b0f14" : node.color}
                      stroke={node.isHead ? "#e8eef5" : node.color}
                      strokeWidth={node.isHead ? 2.5 : 1.75}
                    />
                  </g>
                );
              })}
            </svg>

            <ul className="absolute inset-0" role="list">
              {layout.nodes.map((node) => {
                const isSelected = selectedCommit === node.hash;
                const rowTop = node.y - 22;
                return (
                  <li
                    key={node.hash}
                    style={{ top: rowTop }}
                    className="absolute inset-x-0 px-2"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectCommit?.(node.hash)}
                      style={{ paddingLeft: labelOffset }}
                      className={`group flex h-11 w-full items-center gap-3 rounded-md border px-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400 ${
                        isSelected
                          ? "border-cobalt-400/60 bg-surface-raised"
                          : node.isHighlighted
                            ? "border-amber-400/60 bg-amber-500/10"
                            : "border-transparent hover:border-border-subtle hover:bg-surface-raised/60"
                      }`}
                    >
                      <span className="shrink-0 font-mono text-xs text-ink-muted tabular-nums">
                        {node.shortHash}
                      </span>
                      <span
                        className={`min-w-0 truncate text-xs font-medium ${
                          node.isOrphan ? "text-ink-muted" : "text-ink-primary"
                        }`}
                      >
                        {node.message}
                      </span>
                      <div className="ml-auto hidden shrink-0 items-center sm:flex">
                        <RefBadges node={node} />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
