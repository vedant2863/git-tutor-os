import type { ReactNode } from "react";
import { Activity, GitBranch } from "lucide-react";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-primary">
      <header className="sticky top-0 z-10 border-b border-border-subtle bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-cobalt-500/35 bg-cobalt-500/12 text-cobalt-300">
              <GitBranch className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="flex items-baseline gap-2.5 min-w-0">
              <span className="text-sm font-semibold tracking-tight text-ink-primary truncate">
                Git Tutor OS
              </span>
              <span className="hidden text-xs text-ink-muted sm:inline">
                Interactive Git Workbench
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden items-center gap-1.5 rounded-md border border-border-subtle bg-surface-raised px-2.5 py-1 font-mono text-[11px] text-ink-secondary md:inline-flex">
              <GitBranch className="h-3 w-3 text-cobalt-400" strokeWidth={1.75} aria-hidden="true" />
              feature/foundation-setup
            </span>
            <a
              href="/api/health"
              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 transition-colors hover:border-emerald-400/50 hover:bg-emerald-500/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt-400"
            >
              <Activity className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-mono text-[11px]">/api/health</span>
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-8 sm:px-8 sm:py-10">
        {children}
      </main>

      <footer className="border-t border-border-subtle bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-4 text-xs text-ink-muted sm:px-8">
          <span>Feature-based frontend under <code className="font-mono text-ink-secondary">web/src/features/</code></span>
          <span className="tabular-nums">Next.js 15 · React 19 · Tailwind CSS v4 · TypeScript 5.9</span>
        </div>
      </footer>
    </div>
  );
}
