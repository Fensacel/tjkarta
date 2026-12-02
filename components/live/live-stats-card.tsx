"use client";

import { Activity, ChevronDown, ChevronUp, Gauge, Layers, Pause, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { formatNumber } from "@/lib/utils/format";
import type { FleetSummary } from "@/lib/utils/live-filter";

export interface LiveStatsCardProps {
  /** Simulation is running or frozen by the user. */
  paused: boolean;
  /** Manual rush-hour mode changes traffic speed, dwell and passenger demand. */
  rushHour?: boolean;
  /** WIB wall clock, rendered by the parent ticker. */
  clock: string;
  /** Statistics for the vehicles currently drawn on the map. */
  summary: FleetSummary;
  /** Vehicles in the payload before filtering. */
  trackedTotal: number;
  /** Corridors in the payload before filtering. */
  corridorTotal: number;
  secondsSinceUpdate: number;
  nextRefreshIn: number;
  collapsed?: boolean;
  /** Phone layout: the collapsed row also carries the key figures inline. */
  compact?: boolean;
  onToggle?: () => void;
  className?: string;
}

function Metric({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="text-muted-foreground">{icon}</span>
      <span className="text-muted-foreground">{label}</span>
      <span className="ml-auto text-right">
        <span className="font-mono text-mono-md font-medium tabular-nums">{value}</span>
        {hint ? <span className="ml-1 text-[11px] text-muted-foreground">{hint}</span> : null}
      </span>
    </div>
  );
}

/**
 * Floating telemetry card. Every figure is derived from the simulated snapshot,
 * and the "SIMULASI" chip keeps the distinction from authorised GPS data
 * explicit.
 */
export function LiveStatsCard({
  paused,
  rushHour = false,
  clock,
  summary,
  trackedTotal,
  corridorTotal,
  secondsSinceUpdate,
  nextRefreshIn,
  collapsed = false,
  compact = false,
  onToggle,
  className,
}: LiveStatsCardProps) {
  const stale = secondsSinceUpdate > 45;

  return (
    <div
      className={cn(
        "tj-overlay w-[15.5rem] px-3 py-2.5 text-xs",
        compact && "w-auto max-w-[calc(100vw-4.5rem)]",
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <span className="relative grid size-2 place-items-center">
          <span
            className={cn(
              "absolute size-2 rounded-full",
              paused ? "bg-status-warning" : "bg-status-active",
              !paused && "animate-ping",
            )}
          />
          <span
            className={cn(
              "size-2 rounded-full",
              paused ? "bg-status-warning" : "bg-status-active",
            )}
          />
        </span>
        <span className="font-medium">{paused ? "Simulasi dijeda" : "Simulasi berjalan"}</span>
        <span className="ml-auto font-mono text-mono-sm tabular-nums text-muted-foreground">
          {clock}
        </span>
        {onToggle ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Perluas statistik" : "Ringkas statistik"}
            className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {collapsed ? <ChevronDown className="size-3.5" /> : <ChevronUp className="size-3.5" />}
          </button>
        ) : null}
      </div>

      {collapsed ? (
        compact ? (
          <p className="mt-1 flex items-center gap-1.5 font-mono text-mono-sm tabular-nums text-muted-foreground">
            <span>{formatNumber(summary.total)} bus</span>
            <span aria-hidden="true">·</span>
            <span>
              {summary.avgSpeedKph === null ? "—" : `${summary.avgSpeedKph.toFixed(1)} km/j`}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatNumber(summary.crowded)} padat</span>
          </p>
        ) : null
      ) : (
        <>
          <p className="mt-1.5 flex items-center gap-1.5 rounded bg-status-warning/15 px-1.5 py-1 text-[10px] font-medium uppercase tracking-wide text-status-warning">
            <Activity className="size-3" />
            {rushHour ? "Rush hour aktif · simulasi, bukan GPS" : "Simulasi · bukan GPS resmi"}
          </p>

          <div className="mt-2 space-y-1">
            <Metric
              icon={<Layers className="size-3.5" />}
              label="Koridor"
              value={formatNumber(summary.corridors)}
              hint={`/ ${formatNumber(corridorTotal)}`}
            />
            <Metric
              icon={<Activity className="size-3.5" />}
              label="Armada"
              value={formatNumber(summary.total)}
              hint={`/ ${formatNumber(trackedTotal)}`}
            />
            <Metric
              icon={<Gauge className="size-3.5" />}
              label="Rata-rata"
              value={
                summary.avgSpeedKph === null ? "—" : `${summary.avgSpeedKph.toFixed(1)} km/jam`
              }
            />
            <Metric
              icon={<Pause className="size-3.5" />}
              label="Padat"
              value={formatNumber(summary.crowded)}
              hint={
                summary.avgOccupancy === null
                  ? undefined
                  : `rata-rata ${Math.round(summary.avgOccupancy * 100)}% muatan`
              }
            />
          </div>

          <p className="mt-2 flex items-center gap-1.5 border-t border-border pt-1.5 text-[11px] text-muted-foreground">
            <RefreshCw className={cn("size-3", !paused && !stale && "text-status-active")} />
            <span className="tabular-nums">
              Sinkron {secondsSinceUpdate}s lalu · berikutnya {nextRefreshIn}s
            </span>
          </p>
        </>
      )}
    </div>
  );
}

export default LiveStatsCard;
