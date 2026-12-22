import { Layers, MicOff, ShieldCheck } from "lucide-react";
import { AppShell, FEATURE_MODULES, ModuleLedger, StatusBadge } from "@/shared";

export default function HomePage() {
  return (
    <AppShell>
      <div className="flex flex-col gap-8">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight text-ink-primary sm:text-3xl">
              Feature 1 Foundation
            </h1>
            <p className="text-sm leading-relaxed text-ink-secondary">
              Decomposed frontend shell for learning Git from fundamentals through advanced history
              workflows. Interactive engine, DAG graph, labs, terminal, inspector, and mentor
              runtime will arrive on subsequent feature branches.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <StatusBadge label="Shell Ready" tone="emerald" />
            <StatusBadge label="Offline Mode" tone="cobalt" />
          </div>
        </section>

        <section
          aria-label="Architecture summary"
          className="grid grid-cols-1 divide-y divide-border-subtle rounded-lg border border-border-subtle bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0"
        >
          <div className="flex items-start gap-3 px-5 py-4">
            <Layers className="mt-0.5 h-4 w-4 shrink-0 text-cobalt-400" strokeWidth={1.75} aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-xs font-medium text-ink-muted">Frontend Architecture</p>
              <p className="text-sm font-medium text-ink-primary">Feature-based modules</p>
              <p className="text-xs text-ink-secondary">
                Isolated contracts under <code className="font-mono text-ink-primary">src/features/</code>
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 px-5 py-4">
            <MicOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" strokeWidth={1.75} aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-xs font-medium text-ink-muted">Mentor Runtime</p>
              <p className="text-sm font-medium text-ink-primary">Voice optional</p>
              <p className="text-xs text-ink-secondary">
                Offline 4-step hint ladder works without LiveKit keys
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 px-5 py-4">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" strokeWidth={1.75} aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-xs font-medium text-ink-muted">Health Probe</p>
              <p className="text-sm font-medium text-ink-primary">Container ready</p>
              <p className="text-xs text-ink-secondary">
                Returns JSON status at <code className="font-mono text-ink-primary">/api/health</code>
              </p>
            </div>
          </div>
        </section>

        <ModuleLedger modules={FEATURE_MODULES} />
      </div>
    </AppShell>
  );
}
