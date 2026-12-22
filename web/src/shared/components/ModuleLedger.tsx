import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  Cpu,
  FolderGit2,
  GitCommitHorizontal,
  MessageSquareCode,
  Terminal,
  Trophy,
} from "lucide-react";
import { StatusBadge, type BadgeTone } from "@/shared/components/StatusBadge";
import type { FeatureKey, FeatureModuleSpec, ModuleStatus } from "@/shared/types";

const MODULE_ICONS: Record<FeatureKey, LucideIcon> = {
  "git-engine": Cpu,
  "dag-graph": GitCommitHorizontal,
  labs: BookOpen,
  terminal: Terminal,
  "workspace-inspector": FolderGit2,
  mentor: MessageSquareCode,
  progress: Trophy,
};

const STATUS_META: Record<ModuleStatus, { label: string; tone: BadgeTone }> = {
  scaffolded: { label: "Types ready", tone: "cobalt" },
  optional: { label: "Optional voice", tone: "amber" },
  planned: { label: "Planned", tone: "slate" },
};

interface ModuleLedgerProps {
  modules: readonly FeatureModuleSpec[];
}

export function ModuleLedger({ modules }: ModuleLedgerProps) {
  return (
    <section aria-labelledby="module-ledger-heading" className="overflow-hidden rounded-lg border border-border-subtle bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-5 py-3.5">
        <h2 id="module-ledger-heading" className="text-sm font-semibold text-ink-primary">
          Feature Module Boundaries
        </h2>
        <span className="font-mono text-xs text-ink-muted tabular-nums">
          {modules.length} modules
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border-subtle bg-surface-raised/60 text-xs font-medium text-ink-muted">
              <th scope="col" className="px-5 py-2.5 font-medium">Module</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Directory</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Responsibility</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Next Branch</th>
              <th scope="col" className="px-5 py-2.5 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {modules.map((mod) => {
              const Icon = MODULE_ICONS[mod.key];
              const meta = STATUS_META[mod.status];
              return (
                <tr key={mod.key} className="transition-colors hover:bg-surface-raised/45">
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      <Icon
                        className="h-4 w-4 shrink-0 text-cobalt-400"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-ink-primary">{mod.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-xs text-ink-secondary">
                      {mod.path}
                    </code>
                  </td>
                  <td className="px-4 py-3.5 text-xs leading-relaxed text-ink-secondary max-w-sm">
                    {mod.summary}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <code className="font-mono text-xs text-ink-muted">{mod.targetBranch}</code>
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <StatusBadge label={meta.label} tone={meta.tone} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
