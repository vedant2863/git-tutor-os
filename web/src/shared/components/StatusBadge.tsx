import { cn } from "@/shared/lib/cn";

export type BadgeTone = "cobalt" | "emerald" | "amber" | "slate";

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  className?: string;
}

const TONE_STYLES: Record<BadgeTone, string> = {
  cobalt: "border-cobalt-500/35 bg-cobalt-500/12 text-cobalt-300",
  emerald: "border-emerald-500/35 bg-emerald-500/12 text-emerald-300",
  amber: "border-amber-500/35 bg-amber-500/12 text-amber-300",
  slate: "border-border-strong bg-surface-raised text-ink-secondary",
};

const DOT_STYLES: Record<BadgeTone, string> = {
  cobalt: "bg-cobalt-400",
  emerald: "bg-emerald-400",
  amber: "bg-amber-400",
  slate: "bg-ink-muted",
};

export function StatusBadge({ label, tone = "slate", className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight whitespace-nowrap",
        TONE_STYLES[tone],
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", DOT_STYLES[tone])} aria-hidden="true" />
      {label}
    </span>
  );
}
