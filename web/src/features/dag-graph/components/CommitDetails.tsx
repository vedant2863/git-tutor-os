"use client";

import { useMemo, useState } from "react";
import {
  Bookmark,
  Check,
  Copy,
  FileDiff,
  FileMinus2,
  FilePlus2,
  GitCommitHorizontal,
  Tag,
} from "lucide-react";
import type { CommitHash, GitRepoState } from "@/features/git-engine";
import { getCommitChanges } from "../lib/layout.ts";

export interface CommitDetailsProps {
  readonly state: GitRepoState;
  readonly commitHash: CommitHash | null;
  readonly onSelectParent?: (hash: CommitHash) => void;
  readonly className?: string;
}

/**
 * Inspector panel for a single selected commit in the DAG.
 */
export function CommitDetails({
  state,
  commitHash,
  onSelectParent,
  className = "",
}: CommitDetailsProps) {
  const [copied, setCopied] = useState(false);

  const commit = commitHash ? state.commits[commitHash] : undefined;
  const changes = useMemo(
    () => (commitHash ? getCommitChanges(state, commitHash) : []),
    [state, commitHash],
  );

  const tags = useMemo(() => {
    if (!commitHash) return [];
    return Object.entries(state.refs.tags)
      .filter(([, hash]) => hash === commitHash)
      .map(([name]) => ({
        name,
        meta: state.refs.tagObjects?.[name],
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [state, commitHash]);

  async function handleCopy() {
    if (!commit) return;
    try {
      await navigator.clipboard.writeText(commit.hash);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  }

  return (
    <aside
      aria-label="Commit details"
      className={`flex flex-col rounded-lg border border-border-subtle bg-surface ${className}`}
    >
      <header className="flex items-center gap-2 border-b border-border-subtle px-4 py-2.5">
        <GitCommitHorizontal className="h-4 w-4 text-cobalt-400" aria-hidden="true" />
        <h2 className="text-sm font-medium text-ink-primary">Commit Details</h2>
      </header>

      {!commit ? (
        <div className="px-4 py-8 text-center text-xs text-ink-muted">
          Select a commit node in the graph to inspect its hash, parents, tags, and changed files.
        </div>
      ) : (
        <div className="flex flex-col gap-4 p-4">
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-medium text-ink-primary">{commit.message}</p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="rounded border border-border-subtle bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-cobalt-300 tabular-nums">
                {commit.hash.slice(0, 12)}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded border border-border-subtle bg-surface-raised px-2 py-0.5 text-[11px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Copy full SHA
                  </>
                )}
              </button>
            </div>
          </div>

          <dl className="grid grid-cols-[72px_1fr] gap-y-2 text-xs">
            <dt className="text-ink-muted">Author</dt>
            <dd className="truncate text-ink-secondary">{commit.author}</dd>

            <dt className="text-ink-muted">Date</dt>
            <dd className="font-mono text-[11px] text-ink-secondary tabular-nums">
              {new Date(commit.timestamp).toISOString().replace("T", " ").slice(0, 19)} UTC
            </dd>

            <dt className="text-ink-muted">Parents</dt>
            <dd className="flex flex-wrap gap-1.5">
              {commit.parents.length === 0 ? (
                <span className="text-ink-muted">Root commit</span>
              ) : (
                commit.parents.map((parent) => (
                  <button
                    key={parent}
                    type="button"
                    onClick={() => onSelectParent?.(parent)}
                    className="rounded border border-border-subtle bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary tabular-nums transition-colors hover:border-cobalt-400/60 hover:text-cobalt-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
                  >
                    {parent.slice(0, 7)}
                  </button>
                ))
              )}
            </dd>
          </dl>

          {tags.length > 0 && (
            <div className="flex flex-col gap-1.5 border-t border-border-subtle pt-3">
              <h3 className="text-[11px] font-medium text-ink-muted">Tags</h3>
              {tags.map(({ name, meta }) => (
                <div
                  key={name}
                  className="rounded-md border border-amber-400/40 bg-amber-500/10 px-2.5 py-2 text-xs"
                >
                  <div className="flex items-center gap-1.5 font-mono text-amber-300">
                    {meta?.annotated ? (
                      <Bookmark className="h-3 w-3 fill-amber-300" aria-hidden="true" />
                    ) : (
                      <Tag className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{name}</span>
                    <span className="text-[10px] text-amber-300/80">
                      ({meta?.annotated ? "annotated" : "lightweight"})
                    </span>
                  </div>
                  {meta?.annotated && meta.message && (
                    <p className="mt-1 text-ink-secondary">{meta.message}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-1.5 border-t border-border-subtle pt-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-medium text-ink-muted">
                Changed files
              </h3>
              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                {changes.length}
              </span>
            </div>
            {changes.length === 0 ? (
              <p className="text-xs text-ink-muted">No file changes recorded.</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {changes.map((change) => (
                  <li
                    key={change.path}
                    className="flex items-center gap-2 rounded border border-border-subtle bg-canvas px-2 py-1 font-mono text-[11px]"
                  >
                    {change.status === "added" ? (
                      <FilePlus2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                    ) : change.status === "deleted" ? (
                      <FileMinus2 className="h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
                    ) : (
                      <FileDiff className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                    )}
                    <span className="min-w-0 truncate text-ink-secondary">
                      {change.path}
                    </span>
                    <span className="ml-auto shrink-0 text-[10px] text-ink-muted">
                      {change.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
