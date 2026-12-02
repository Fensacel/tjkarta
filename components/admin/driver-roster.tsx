"use client";

import { Badge } from "@/components/ui/badge";
import { formatIsoRelative } from "@/lib/utils/format";
import type { DriverRow } from "@/types/ops";

/** Row list of drivers, one button per driver. */
export function DriverRoster({
  rows,
  onSelect,
}: {
  rows: DriverRow[];
  onSelect: (id: string) => void;
}) {
  if (rows.length === 0) return null;

  return (
    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
      {rows.map((driver) => (
        <li key={driver.id}>
          <button
            type="button"
            onClick={() => onSelect(driver.id)}
            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-xs font-semibold">
              {driver.name.slice(0, 2).toUpperCase()}
            </span>

            <span className="min-w-0 flex-1 space-y-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm font-medium">{driver.name}</span>
                {driver.active ? (
                  <Badge variant="success">Aktif</Badge>
                ) : (
                  <Badge variant="outline">Nonaktif</Badge>
                )}
                {driver.shiftStatus === "ON_SHIFT" ? (
                  <Badge variant="accent">Bertugas</Badge>
                ) : null}
                {driver.openIncidentCount > 0 ? (
                  <Badge variant="warning">{driver.openIncidentCount} insiden</Badge>
                ) : null}
              </span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {driver.email} · SIM {driver.licenseNumber}
              </span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {driver.busFleetNumber ? `Bus ${driver.busFleetNumber}` : "Tanpa bus"} ·{" "}
                {driver.routeLabel ?? "Tanpa rute"} · login terakhir{" "}
                {formatIsoRelative(driver.lastLoginAt)}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}