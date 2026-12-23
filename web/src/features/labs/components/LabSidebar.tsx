"use client";

import {
  BookOpen,
  CheckCircle2,
  Circle,
  PlayCircle,
  RotateCcw,
  XCircle,
} from "lucide-react";
import type {
  GitLabDefinition,
  LabEvaluationSummary,
  RoadmapStatus,
} from "../types.ts";

export interface LabSidebarProps {
  readonly labs: readonly GitLabDefinition[];
  readonly activeLab: GitLabDefinition;
  readonly evaluation: LabEvaluationSummary | null;
  readonly completedLabIds?: readonly string[];
  readonly streakDays?: number;
  readonly onSelectLab: (labId: string) => void;
  readonly onRunChecks: () => void;
  readonly onResetLab: () => void;
  readonly className?: string;
}

const STATUS_META: Readonly<
  Record<RoadmapStatus, { readonly label: string; readonly className: string }>
> = {
  covered: {
    label: "Covered",
    className: "border-emerald-400/40 bg-emerald-500/10 text-emerald-300",
  },
  mostly_covered: {
    label: "Mostly covered",
    className: "border-cyan-400/40 bg-cyan-500/10 text-cyan-300",
  },
  in_progress: {
    label: "In progress",
    className: "border-amber-400/50 bg-amber-500/15 text-amber-300",
  },
  planned: {
    label: "Planned",
    className: "border-border-strong bg-canvas text-ink-muted",
  },
};

/**
 * Curriculum selector, active lab brief, objectives, and live check runner.
 */
export function LabSidebar({
  labs,
  activeLab,
  evaluation,
  completedLabIds = [],
  streakDays = 0,
  onSelectLab,
  onRunChecks,
  onResetLab,
  className = "",
}: LabSidebarProps) {
  const statusInfo = STATUS_META[activeLab.roadmapStatus];
  const completedSet = new Set(completedLabIds);

  return (
    <aside
      aria-label="Git labs and verification checks"
      className={`flex flex-col rounded-lg border border-border-subtle bg-surface ${className}`}
    >
      <header className="flex items-center justify-between gap-2 border-b border-border-subtle px-4 py-2.5">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-cobalt-400" aria-hidden="true" />
          <h2 className="text-sm font-medium text-ink-primary">Labs</h2>
        </div>
        <span className="font-mono text-[11px] text-ink-muted tabular-nums">
          {completedLabIds.length}/{labs.length}
          {streakDays > 0 ? ` · ${streakDays}d` : ""}
        </span>
      </header>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-3">
        <div className="flex flex-col gap-1">
          {labs.map((lab) => {
            const isActive = lab.id === activeLab.id;
            const isDone = completedSet.has(lab.id);
            const meta = STATUS_META[lab.roadmapStatus];
            return (
              <button
                key={lab.id}
                type="button"
                onClick={() => onSelectLab(lab.id)}
                className={`flex flex-col gap-1 rounded-md border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400 ${
                  isActive
                    ? "border-cobalt-400/60 bg-surface-raised"
                    : "border-border-subtle bg-canvas hover:border-border-strong"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 font-mono text-[10px] text-ink-muted tabular-nums">
                    {isDone && (
                      <CheckCircle2
                        className="h-3 w-3 text-emerald-400"
                        aria-label="Completed"
                      />
                    )}
                    Phase {lab.phase}
                  </span>
                  <span
                    className={`rounded border px-1 py-0.5 text-[9px] font-medium ${meta.className}`}
                  >
                    {meta.label}
                  </span>
                </div>
                <span className="text-xs font-medium leading-snug text-ink-primary">
                  {lab.title}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 border-t border-border-subtle pt-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] text-cobalt-300">
                Phase {activeLab.phase}
              </span>
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${statusInfo.className}`}
              >
                {statusInfo.label}
              </span>
            </div>
            <h3 className="text-sm font-semibold text-ink-primary">
              {activeLab.title}
            </h3>
            <p className="text-xs leading-relaxed text-ink-secondary">
              {activeLab.goal}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] font-medium text-ink-muted">Objectives</p>
            <ul className="space-y-1 text-xs text-ink-secondary">
              {activeLab.objectives.map((obj) => (
                <li key={obj} className="flex items-start gap-1.5">
                  <Circle
                    className="mt-1 h-2 w-2 shrink-0 fill-ink-muted text-ink-muted"
                    aria-hidden="true"
                  />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap gap-1">
            {activeLab.commandFamilies.map((cmd) => (
              <code
                key={cmd}
                className="rounded border border-border-subtle bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary"
              >
                {cmd}
              </code>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRunChecks}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-emerald-400/60 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
            >
              <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Run Checks
            </button>
            <button
              type="button"
              onClick={onResetLab}
              title="Reset lab"
              aria-label="Reset lab"
              className="inline-flex items-center justify-center rounded-md border border-border-subtle bg-surface-raised p-1.5 text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-400"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {evaluation && (
            <div className="space-y-1.5 border-t border-border-subtle pt-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink-primary">
                  {evaluation.allPassed ? "All checks passed" : "Check results"}
                </span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    evaluation.allPassed ? "text-emerald-300" : "text-amber-300"
                  }`}
                >
                  {evaluation.passed}/{evaluation.total}
                </span>
              </div>
              <ul className="space-y-1.5">
                {evaluation.results.map((result) => (
                  <li
                    key={result.id}
                    className={`rounded-md border px-2 py-1.5 text-[11px] ${
                      result.passed
                        ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                        : "border-rose-400/40 bg-rose-500/10 text-rose-300"
                    }`}
                  >
                    <div className="flex items-start gap-1.5 font-medium">
                      {result.passed ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{result.label}</span>
                    </div>
                    <p className="mt-0.5 pl-5 text-[10px] text-ink-secondary">
                      {result.detail}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
