"use client";

import { ChevronDown, ChevronUp, Info } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { formatNumber } from "@/lib/utils/format";

export interface CommandLegendProps {
  /** Age of the simulated snapshot, in seconds. */
  ageSeconds: number;
  vehicles: number;
  corridors: number;
  incidents: number;
  collapsed?: boolean;
  onToggle?: () => void;
  className?: string;
}

function Row({ swatch, label, hint }: { swatch: React.ReactNode; label: string; hint?: string }) {
  return (
    <span className="flex items-start gap-2">
      <span className="mt-0.5 flex size-3.5 shrink-0 items-center justify-center">{swatch}</span>
      <span className="min-w-0">
        <span className="block leading-tight">{label}</span>
        {hint ? <span className="block text-[10px] text-muted-foreground">{hint}</span> : null}
      </span>
    </span>
  );
}

const DOT = (className: string) => <span className={cn("size-2.5 rounded-full", className)} />;

/**
 * Map legend.
 *
 * Two data families are drawn on this map and the legend keeps them apart: the
 * simulated fleet (coloured by corridor, freshness from the snapshot clock) and
 * verified operational incidents from the database. Official vehicle GPS is not
 * available, so no legend entry pretends a position is a GPS fix.
 */
export function CommandLegend({
  ageSeconds,
  vehicles,
  corridors,
  incidents,
  collapsed = false,
  onToggle,
  className,
}: CommandLegendProps) {
  const fresh = ageSeconds <= 30;
  const delayed = ageSeconds > 30 && ageSeconds <= 120;

  return (
    <div className={cn("tj-overlay w-[15.5rem] px-3 py-2.5 text-xs", className)}>
      <div className="flex items-center gap-2">
        <span className="font-medium">Legenda peta</span>
        {onToggle ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Perluas legenda" : "Ringkas legenda"}
            className="ml-auto rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {collapsed ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
        ) : null}
      </div>

      {collapsed ? null : (
        <div className="mt-2 space-y-1.5 text-[11px]">
          <p className="tj-label">Posisi simulasi</p>
          <Row
            swatch={
              <span className="size-2.5 rounded-[3px] border border-white bg-primary dark:border-neutral-800" />
            }
            label="Armada simulasi"
            hint={`${formatNumber(vehicles)} bus · ${formatNumber(corridors)} koridor`}
          />
          <Row
            swatch={DOT(fresh ? "bg-status-active" : "bg-muted-foreground/40")}
            label={`Posisi ${fresh ? "segar" : delayed ? "tertunda" : "basi"}`}
            hint={`pembaruan ${Math.max(0, Math.round(ageSeconds))}s lalu`}
          />
          <Row
            swatch={
              <span className="size-2.5 rounded-full border border-dashed border-foreground/60" />
            }
            label="GPS resmi tidak tersedia"
            hint="tidak ada feed posisi resmi"
          />

          <p className="tj-label pt-1">Operasional</p>
          <Row
            swatch={
              <span className="size-2.5 rounded-full border border-white bg-status-critical dark:border-neutral-800" />
            }
            label="Insiden kritis"
            hint={`${formatNumber(incidents)} lokasi terlaporkan`}
          />
          <Row
            swatch={
              <span className="size-2.5 rounded-full border border-white bg-status-warning dark:border-neutral-800" />
            }
            label="Insiden tinggi"
          />
          <Row
            swatch={
              <span className="size-2.5 rounded-full border border-white bg-status-info dark:border-neutral-800" />
            }
            label="Insiden sedang"
          />
          <Row swatch={DOT("bg-status-neutral")} label="Insiden rendah" />

          <p className="flex items-start gap-1.5 border-t border-border pt-1.5 text-[10px] leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 size-3 shrink-0" />
            Garis koridor memakai geometri `shapes.txt` GTFS. Pergerakan bus adalah simulasi
            deterministik, bukan pelacakan GPS.
          </p>
        </div>
      )}
    </div>
  );
}

export default CommandLegend;
