"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Rocket,
  RotateCcw,
  Tag,
  XCircle,
} from "lucide-react";
import type { GitRepoState } from "@/features/git-engine";
import { bumpSemVer, explainBump } from "../lib/semver.ts";
import type {
  BumpKind,
  DeployEnvironment,
  ReleaseRecord,
  RenderDeploymentState,
} from "../types.ts";

export interface ReleasesCiPanelProps {
  readonly state: GitRepoState;
  readonly releases: readonly ReleaseRecord[];
  readonly deployState: RenderDeploymentState;
  readonly onCreateRelease: (tagName: string) => void;
  readonly onDeploy: (environment: DeployEnvironment, version: string) => void;
  readonly onRollback: (environment: DeployEnvironment, version: string) => void;
  readonly className?: string;
}

/**
 * Simulated Phase 5 SemVer helper + Phase 6 GitHub Releases, Actions CI,
 * and Render development/production deploy & rollback panel.
 */
export function ReleasesCiPanel({
  state,
  releases,
  deployState,
  onCreateRelease,
  onDeploy,
  onRollback,
  className = "",
}: ReleasesCiPanelProps) {
  const [baseVersion, setBaseVersion] = useState("v1.0.0");
  const [bumpKind, setBumpKind] = useState<BumpKind>("minor");

  const nextVersion = useMemo(
    () => bumpSemVer(baseVersion, bumpKind),
    [baseVersion, bumpKind],
  );

  const localTags = useMemo(
    () => Object.keys(state.refs.tags).sort(),
    [state.refs.tags],
  );

  const latestRun = deployState.ciRuns[0] ?? null;

  return (
    <section
      aria-label="Releases and CI/CD simulator"
      className={`flex flex-col rounded-lg border border-border-subtle bg-surface ${className}`}
    >
      <header className="flex items-center justify-between gap-2 border-b border-border-subtle px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Rocket className="h-4 w-4 text-cobalt-400" aria-hidden="true" />
          <h2 className="text-sm font-medium text-ink-primary">
            Releases &amp; Render CI/CD
          </h2>
        </div>
        <span className="rounded border border-border-strong bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
          Simulated pipeline
        </span>
      </header>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 text-xs">
        {/* SemVer Calculator (Phase 5) */}
        <div className="space-y-2 rounded-md border border-border-subtle bg-canvas p-3">
          <h3 className="text-[11px] font-medium text-ink-muted">
            SemVer Calculator
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={baseVersion}
              onChange={(event) => setBaseVersion(event.target.value)}
              aria-label="Base SemVer version"
              className="w-24 rounded border border-border-strong bg-surface px-2 py-1 font-mono text-xs text-ink-primary focus:border-cobalt-400 focus:outline-none"
            />
            {(["patch", "minor", "major"] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setBumpKind(kind)}
                className={`rounded border px-2 py-1 font-mono text-[11px] transition-colors ${
                  bumpKind === kind
                    ? "border-cobalt-400/60 bg-cobalt-500/15 text-cobalt-300"
                    : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong"
                }`}
              >
                {kind}
              </button>
            ))}
            <span className="ml-auto font-mono text-xs text-emerald-300 tabular-nums">
              {nextVersion ?? "invalid"}
            </span>
          </div>
          <p className="text-[11px] text-ink-muted">{explainBump(bumpKind)}</p>
        </div>

        {/* GitHub Releases from Tags */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              Tags -&gt; GitHub Releases
            </h3>
            <span className="font-mono text-[11px] text-ink-muted tabular-nums">
              {releases.length}
            </span>
          </div>

          {localTags.length === 0 ? (
            <p className="rounded border border-dashed border-border-subtle px-2.5 py-2 text-[11px] text-ink-muted">
              No local tags yet. Create one with <code className="font-mono text-ink-secondary">git tag -a v1.0.0 -m &quot;...&quot;</code>.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {localTags.map((tag) => {
                const released = releases.some((r) => r.tagName === tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    disabled={released}
                    onClick={() => onCreateRelease(tag)}
                    className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-amber-500/10 px-2 py-1 font-mono text-[11px] text-amber-300 disabled:opacity-50"
                  >
                    {released ? `${tag} (released)` : `Release ${tag}`}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Latest CI Run */}
        {latestRun && (
          <div className="space-y-1.5 rounded-md border border-border-subtle bg-canvas p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-ink-primary">
                CI Run: {latestRun.ref} ({latestRun.environment})
              </span>
              <span
                className={
                  latestRun.status === "passed"
                    ? "text-[11px] font-medium text-emerald-300"
                    : "text-[11px] font-medium text-rose-300"
                }
              >
                {latestRun.status}
              </span>
            </div>
            <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {latestRun.stages.map((stage) => (
                <li
                  key={stage.name}
                  className="flex items-center gap-1.5 rounded border border-border-subtle bg-surface px-2 py-1 font-mono text-[10px]"
                >
                  {stage.status === "passed" ? (
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  ) : stage.status === "failed" ? (
                    <XCircle className="h-3 w-3 text-rose-400" aria-hidden="true" />
                  ) : (
                    <Clock className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                  )}
                  <span className="text-ink-secondary">{stage.name}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Render Environments */}
        <div className="grid gap-2 sm:grid-cols-2">
          {(["development", "production"] as const).map((env) => {
            const envState = deployState[env];
            const prev = envState.history.find(
              (h) => h.version !== envState.activeVersion,
            );
            return (
              <div
                key={env}
                className="flex flex-col gap-2 rounded-md border border-border-subtle bg-canvas p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium capitalize text-ink-primary">
                    {env}
                  </span>
                  <span className="font-mono text-[11px] text-emerald-300 tabular-nums">
                    {envState.activeVersion ?? "undeployed"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {releases.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onDeploy(env, releases[releases.length - 1].tagName)
                      }
                      className="rounded border border-cobalt-400/50 bg-cobalt-500/15 px-2 py-1 text-[10px] font-medium text-cobalt-300 hover:bg-cobalt-500/25"
                    >
                      Deploy {releases[releases.length - 1].tagName}
                    </button>
                  )}
                  {prev && (
                    <button
                      type="button"
                      onClick={() => onRollback(env, prev.version)}
                      className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-amber-500/10 px-2 py-1 text-[10px] font-medium text-amber-300 hover:bg-amber-500/20"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Rollback {prev.version}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
