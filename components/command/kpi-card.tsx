"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type KpiTone = "neutral" | "active" | "warning" | "critical" | "info";

const TONE_STYLES: Record<KpiTone, { icon: string; value: string; bar: string }> = {
  neutral: { icon: "bg-muted text-muted-foreground", value: "text-foreground", bar: "bg-status-neutral" },
  active: {
    icon: "bg-status-active/12 text-status-active",
    value: "text-foreground",
    bar: "bg-status-active",
  },
  warning: {
    icon: "bg-status-warning/12 text-status-warning",
    value: "text-foreground",
    bar: "bg-status-warning",
  },
  critical: {
    icon: "bg-status-critical/12 text-status-critical",
    value: "text-foreground",
    bar: "bg-status-critical",
  },
  info: { icon: "bg-status-info/12 text-status-info", value: "text-foreground", bar: "bg-status-info" },
};

export interface KpiCardProps {
  label: string;
  /** Primary figure, already formatted. `null` renders the unavailable state. */
  value: string | null;
  icon: LucideIcon;
  tone?: KpiTone;
  hint?: string;
  /** Secondary line, e.g. the critical incident count. */
  detail?: string;
  /** 0..1 progress shown as a thin bar under the figure. */
  progress?: number | null;
  /** Explanation shown when `value` is null. */
  unavailableHint?: string;
  className?: string;
}

/**
 * Operational KPI card. Figures are always passed in from a real query; when a
 * query cannot run (no authorised session, database offline) the card renders an
 * explicit unavailable state instead of a placeholder number.
 */
export function KpiCard({
  label,
  value,
  icon: Icon,
  tone = "neutral",
  hint,
  detail,
  progress = null,
  unavailableHint,
  className,
}: KpiCardProps) {
  const styles = TONE_STYLES[tone];
  const unavailable = value === null;

  return (
    <div className={cn("tj-card flex flex-col gap-3 p-4", className)}>
      <div className="flex items-start gap-3">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", styles.icon)}>
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="tj-label">{label}</p>
          <p
            className={cn(
              "mt-1 font-mono text-[26px] font-semibold leading-none tabular-nums",
              unavailable && "text-muted-foreground",
            )}
          >
            {unavailable ? "—" : value}
          </p>
        </div>
      </div>

      {progress !== null && !unavailable ? (
        <div className="h-1 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
          <div
            className={cn("h-full rounded-full", styles.bar)}
            style={{ width: `${Math.min(100, Math.max(2, progress * 100))}%` }}
          />
        </div>
      ) : null}

      {unavailable ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {unavailableHint ?? "Data belum tersedia."}
        </p>
      ) : (
        <div className="space-y-0.5 text-xs text-muted-foreground">
          {hint ? <p>{hint}</p> : null}
          {detail ? <p className="font-medium text-foreground/80">{detail}</p> : null}
        </div>
      )}
    </div>
  );
}

export default KpiCard;
