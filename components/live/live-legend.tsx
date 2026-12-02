"use client";

import { ChevronDown, ChevronUp, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils/cn";
import { routeColor } from "@/lib/utils/route-color";
import { occupancyTone } from "@/lib/utils/live-filter";
import type { LiveRoute } from "@/types/transjakarta";

export interface LiveLegendProps {
  /** Corridors currently drawn, richest fleet first. */
  corridors: LiveRoute[];
  /** Visible fleet size per corridor id. */
  countByRoute: Map<string, number>;
  collapsed?: boolean;
  onToggle?: () => void;
  className?: string;
}

function Row({ children }: { children: React.ReactNode }) {
  return <span className="flex items-center gap-2">{children}</span>;
}

/** Compact legend: marker colours, direction, cluster and route line styles. */
export function LiveLegend({
  corridors,
  countByRoute,
  collapsed = false,
  onToggle,
  className,
}: LiveLegendProps) {
  const shown = corridors.slice(0, 5);

  return (
    <div className={cn("tj-overlay w-[15rem] px-3 py-2.5 text-xs", className)}>
      <div className="flex items-center gap-2">
        <span className="font-medium">Legenda</span>
        <span className="ml-auto flex items-center gap-1 text-[10px] text-muted-foreground">
          <Info className="size-3" />
          simulasi
        </span>
        {onToggle ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Perluas legenda" : "Ringkas legenda"}
            className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {collapsed ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
        ) : null}
      </div>

      {collapsed ? null : (
        <div className="mt-2 space-y-1.5 text-[11px]">
          <Row>
            <span className="tj-veh tj-veh--legend">
              <span className="tj-veh__body">
                <span className="tj-veh__shell">
                  <span className="tj-veh__windshield" />
                  <span className="tj-veh__rear-window" />
                </span>
              </span>
            </span>
            <span>Bus simulasi: warna = koridor, bagian depan = arah</span>
          </Row>
          <Row>
            <span className="tj-veh tj-veh--legend" data-selected="true">
              <span className="tj-veh__body">
                <span className="tj-veh__shell">
                  <span className="tj-veh__windshield" />
                  <span className="tj-veh__rear-window" />
                </span>
              </span>
            </span>
            <span>Bus terpilih (cincin)</span>
          </Row>
          <Row>
            <span className="tj-cluster" data-size="sm">
              12
            </span>
            <span>Klaster: jumlah bus bila berdekatan</span>
          </Row>
          <Row>
            <span className="h-1 w-5 rounded-full bg-primary" />
            <span>Garis koridor, arah berangkat</span>
          </Row>
          <Row>
            <span
              className="h-1 w-5 rounded-full bg-primary opacity-80"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, transparent 0 3px, hsl(var(--surface)) 3px 6px)",
              }}
            />
            <span>Garis koridor, arah kembali</span>
          </Row>
          <Row>
            <span className="h-1.5 w-5 rounded-full bg-foreground/80 ring-2 ring-white" />
            <span>Koridor terpilih / disorot: garis tebal + label no.</span>
          </Row>
          <Row>
            <span className="h-1 w-5 rounded-full bg-foreground/20" />
            <span>Garis tipis: koridor di luar filter</span>
          </Row>
          <Row>
            <span className="flex items-center gap-1">
              {["Renggang", "Sedang", "Padat"].map((level) => (
                <Badge key={level} variant={occupancyTone(level)} className="px-1.5 py-0">
                  {level}
                </Badge>
              ))}
            </span>
          </Row>
          <p className="text-muted-foreground">Muatan armada (badge pada daftar)</p>

          {shown.length > 0 ? (
            <div className="space-y-1 border-t border-border pt-1.5">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                Koridor tampil
              </p>
              {shown.map((route) => (
                <Row key={route.id}>
                  <span
                    className="size-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: routeColor(route.color) }}
                  />
                  <span className="truncate font-medium">{route.shortName}</span>
                  <span className="ml-auto shrink-0 tabular-nums text-muted-foreground">
                    {countByRoute.get(route.id) ?? route.vehicleCount} bus
                  </span>
                </Row>
              ))}
              {corridors.length > shown.length ? (
                <p className="text-muted-foreground">
                  +{corridors.length - shown.length} koridor lain
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default LiveLegend;
