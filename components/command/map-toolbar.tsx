"use client";

import { BusFront, MapPin, Maximize2, Route as RouteIcon, TriangleAlert, LocateFixed } from "lucide-react";
import type { MapLayers } from "@/lib/utils/map-layers";
import { cn } from "@/lib/utils/cn";
import { formatNumber } from "@/lib/utils/format";

export interface MapToolbarCounts {
  vehicles: number;
  routes: number;
  incidents: number;
  stops: number;
}

export interface MapToolbarProps {
  layers: MapLayers;
  onLayersChange: (layers: MapLayers) => void;
  /** Return the camera to central Jakarta. */
  onRecenter: () => void;
  /** Fit the camera to every corridor currently drawn. */
  onFitAll: () => void;
  counts: MapToolbarCounts;
  className?: string;
}

interface LayerToggle {
  key: keyof MapLayers;
  label: string;
  icon: typeof BusFront;
  count: (counts: MapToolbarCounts) => number;
}

const TOGGLES: LayerToggle[] = [
  { key: "vehicles", label: "Semua kendaraan", icon: BusFront, count: (c) => c.vehicles },
  { key: "routes", label: "Koridor aktif", icon: RouteIcon, count: (c) => c.routes },
  { key: "incidents", label: "Insiden", icon: TriangleAlert, count: (c) => c.incidents },
  { key: "stops", label: "Halte", icon: MapPin, count: (c) => c.stops },
];

/**
 * Map layer toolbar. Every control changes what is drawn immediately; nothing
 * here is decorative.
 */
export function MapToolbar({
  layers,
  onLayersChange,
  onRecenter,
  onFitAll,
  counts,
  className,
}: MapToolbarProps) {
  return (
    <div
      className={cn(
        "tj-overlay flex max-w-full items-center gap-1 overflow-x-auto p-1",
        className,
      )}
      role="toolbar"
      aria-label="Kontrol lapisan peta"
    >
      {TOGGLES.map((toggle) => {
        const Icon = toggle.icon;
        const active = layers[toggle.key];
        const value = toggle.count(counts);

        return (
          <button
            key={toggle.key}
            type="button"
            aria-pressed={active}
            onClick={() => onLayersChange({ ...layers, [toggle.key]: !active })}
            title={active ? `Sembunyikan ${toggle.label}` : `Tampilkan ${toggle.label}`}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-label-md transition-colors",
              active
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className={cn("size-3.5", active ? "text-primary" : "text-muted-foreground")} />
            <span className="hidden sm:inline">{toggle.label}</span>
            <span className="font-mono text-mono-sm tabular-nums text-muted-foreground">
              {formatNumber(value)}
            </span>
          </button>
        );
      })}

      <span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-border" />

      <button
        type="button"
        onClick={onRecenter}
        title="Pusatkan ke Jakarta"
        aria-label="Pusatkan peta ke Jakarta"
        className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <LocateFixed className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={onFitAll}
        title="Sesuaikan ke semua koridor"
        aria-label="Sesuaikan peta ke semua koridor"
        className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <Maximize2 className="size-3.5" />
      </button>
    </div>
  );
}

export default MapToolbar;
