"use client";

import * as React from "react";
import { ArrowLeftRight, Gauge } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { RouteBadge } from "@/components/common/route-badge";
import { cn } from "@/lib/utils/cn";
import { formatNumber } from "@/lib/utils/format";
import { directionLabel, occupancyTone } from "@/lib/utils/live-filter";
import type { LiveRoute, LiveVehicle } from "@/types/transjakarta";

export interface LiveVehicleListProps {
  vehicles: LiveVehicle[];
  routesById: Map<string, LiveRoute>;
  selectedVehicleId?: string | null;
  onSelect: (vehicleId: string) => void;
  /** Highlights the corridor on the map while the row is hovered. */
  onHoverRoute?: (routeId: string | null) => void;
  className?: string;
  /** Rows rendered before the list is truncated; keeps the DOM bounded. */
  limit?: number;
}

interface VehicleRowProps {
  vehicle: LiveVehicle;
  route: LiveRoute | undefined;
  selected: boolean;
  onSelect: (vehicleId: string) => void;
  onHoverRoute?: (routeId: string | null) => void;
}

/** One fleet row: corridor, fleet number, direction, speed and load. */
const VehicleRow = React.memo(function VehicleRow({
  vehicle,
  route,
  selected,
  onSelect,
  onHoverRoute,
}: VehicleRowProps) {
  const speedKph = Math.round(vehicle.speedMps * 3.6);

  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={() => onSelect(vehicle.id)}
        onMouseEnter={() => onHoverRoute?.(vehicle.routeId)}
        onMouseLeave={() => onHoverRoute?.(null)}
        onFocus={() => onHoverRoute?.(vehicle.routeId)}
        onBlur={() => onHoverRoute?.(null)}
        className={cn(
          "flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-colors",
          selected
            ? "border-primary bg-accent"
            : "border-transparent hover:border-border hover:bg-muted",
        )}
      >
        <RouteBadge
          shortName={vehicle.shortName}
          color={vehicle.color}
          textColor={route?.textColor}
          size="sm"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-mono text-mono-md tabular-nums">
            {vehicle.plate}
          </span>
          <span className="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
            <ArrowLeftRight className="size-3 shrink-0" />
            {directionLabel(vehicle.direction)}
            {route ? <span className="truncate">· {route.longName}</span> : null}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="flex items-center justify-end gap-1 font-mono text-mono-sm tabular-nums">
            <Gauge className="size-3 text-muted-foreground" />
            {speedKph}
          </span>
          <Badge variant={occupancyTone(vehicle.occupancyLabel)} className="mt-0.5 px-1.5 py-0">
            {vehicle.occupancyLabel}
          </Badge>
        </span>
      </button>
    </li>
  );
});

/** Scrollable fleet list shared by the desktop panel and the mobile sheet. */
export function LiveVehicleList({
  vehicles,
  routesById,
  selectedVehicleId = null,
  onSelect,
  onHoverRoute,
  className,
  limit = 400,
}: LiveVehicleListProps) {
  const rows = React.useMemo(() => vehicles.slice(0, limit), [vehicles, limit]);

  if (rows.length === 0) {
    return (
      <p
        className={cn(
          "rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground",
          className,
        )}
      >
        Tidak ada armada yang cocok dengan filter ini.
      </p>
    );
  }

  return (
    <div className={cn("space-y-1", className)}>
      <ul className="space-y-1">
        {rows.map((vehicle) => (
          <VehicleRow
            key={vehicle.id}
            vehicle={vehicle}
            route={routesById.get(vehicle.routeId)}
            selected={vehicle.id === selectedVehicleId}
            onSelect={onSelect}
            onHoverRoute={onHoverRoute}
          />
        ))}
      </ul>
      <p className="px-1 pt-1 text-[11px] text-muted-foreground">
        {formatNumber(rows.length)} dari {formatNumber(vehicles.length)} armada ditampilkan.
      </p>
    </div>
  );
}

export default LiveVehicleList;
