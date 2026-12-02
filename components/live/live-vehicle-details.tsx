"use client";

import * as React from "react";
import Link from "next/link";
import { Crosshair, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { RouteBadge, StatBlock } from "@/components/common/route-badge";
import { formatClock, formatDistance, formatMinutes } from "@/lib/utils/format";
import { directionLabel, occupancyTone } from "@/lib/utils/live-filter";
import { routeColor } from "@/lib/utils/route-color";
import type { VehicleProjection } from "@/lib/utils/live-sim";
import type { LiveRoute, LiveVehicle } from "@/types/transjakarta";

export interface LiveVehicleDetailsProps {
  vehicle: LiveVehicle | null;
  route: LiveRoute | undefined;
  /** Latest simulated projection published by the map layer. */
  projection: VehicleProjection | null;
  /** Halte names of the vehicle corridor, used for the next halte label. */
  corridor: { stopNames: string[] } | undefined;
  /** Epoch ms the snapshot offsets were planned for. */
  generatedAt: number;
  /** Wall clock, refreshed by the screen ticker. */
  now: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onFocusOnMap: () => void;
  side: "right" | "bottom";
}

/** Freshness of the simulated feed, never labelled as live tracking. */
function freshnessLabel(ageSec: number): { label: string; tone: "success" | "warning" | "default" } {
  if (ageSec <= 30) return { label: "Segar", tone: "success" };
  if (ageSec <= 120) return { label: "Tertunda", tone: "warning" };
  return { label: "Basi", tone: "default" };
}

function Field({
  label,
  value,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="flex items-baseline gap-3 border-b border-border/70 py-1.5 last:border-0">
      <span className="w-32 shrink-0 text-label-sm uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="min-w-0 flex-1 text-sm font-medium">{value}</span>
      {hint ? <span className="shrink-0 text-[11px] text-muted-foreground">{hint}</span> : null}
    </div>
  );
}

/**
 * Vehicle inspector. Only fields the simulated snapshot actually carries are
 * shown; the panel states its data source and never claims official GPS.
 */
export function LiveVehicleDetails({
  vehicle,
  route,
  projection,
  corridor,
  generatedAt,
  now,
  open,
  onOpenChange,
  onFocusOnMap,
  side,
}: LiveVehicleDetailsProps) {
  const ageSec = Math.max(0, Math.round((now - generatedAt) / 1000));
  const freshness = freshnessLabel(ageSec);
  const speedKph = vehicle ? Math.round((projection?.speedMps ?? vehicle.speedMps) * 3.6) : 0;
  const nextStop = projection ? corridor?.stopNames[projection.nextStopIndex] : undefined;
  const lastStop =
    projection?.lastStopIndex === null || projection?.lastStopIndex === undefined
      ? undefined
      : corridor?.stopNames[projection.lastStopIndex];
  const etaSec = projection?.nextStopEtaSec ?? null;
  const crowd = projection?.crowd ?? vehicle?.crowd ?? 0;
  const occupancy = projection?.occupancy ?? vehicle?.occupancy ?? 0;
  const occupancyLabel = projection?.occupancyLabel ?? vehicle?.occupancyLabel ?? "Renggang";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} className="w-full gap-3 sm:max-w-sm">
        {vehicle ? (
          <>
            <SheetHeader>
              <div className="flex items-center gap-2">
                <RouteBadge
                  shortName={vehicle.shortName}
                  color={vehicle.color}
                  textColor={route?.textColor}
                />
                <Badge variant={occupancyTone(occupancyLabel)}>
                  {occupancyLabel}
                </Badge>
                <span
                  className="size-2.5 rounded-sm"
                  style={{ backgroundColor: routeColor(vehicle.color) }}
                />
              </div>
              <SheetTitle className="font-mono text-title-lg tabular-nums">
                {vehicle.plate}
              </SheetTitle>
              <SheetDescription>
                {route ? `${route.longName} · ` : ""}
                {directionLabel(vehicle.direction)} · {vehicle.service}
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-wrap gap-2">
              <StatBlock
                label="Kecepatan"
                value={`${speedKph} km/jam`}
                hint="kecepatan rencana simulasi"
                className="min-w-[9rem] flex-1"
              />
              <StatBlock
                label="Muatan"
                value={`${crowd}/${vehicle.capacity}`}
                hint={`${Math.round(occupancy * 100)}% kapasitas`}
                className="min-w-[9rem] flex-1"
              />
            </div>

            <div className="rounded-lg border border-border bg-card px-3 py-1">
              <Field
                label="Status bus"
                value={
                  projection?.isStoppedAtStop
                    ? `Berhenti di ${lastStop ?? "halte"}`
                    : lastStop
                      ? `Bergerak · dari ${lastStop}`
                      : "Bergerak menuju halte"
                }
                hint={
                  projection?.isStoppedAtStop
                    ? `± ${Math.ceil(projection.dwellRemainingSec)} dtk`
                    : undefined
                }
              />
              <Field
                label="Penumpang halte"
                value={`${projection?.boardedPassengers ?? 0} naik · ${
                  projection?.alightedPassengers ?? 0
                } turun`}
                hint={lastStop ?? "Belum berhenti"}
              />
              <Field
                label="Halte berikutnya"
                value={nextStop ?? "—"}
                hint={projection ? formatDistance(projection.nextStopAheadM) : undefined}
              />
              <Field
                label="Estimasi tiba"
                value={
                  etaSec === null || etaSec === undefined
                    ? "Tidak diketahui"
                    : `± ${formatMinutes(etaSec / 60)}`
                }
                hint="dari kecepatan simulasi"
              />
              <Field
                label="Posisi simulasi"
                value={
                  projection ? (
                    <span className="font-mono text-mono-md tabular-nums">
                      {projection.lat.toFixed(5)}, {projection.lng.toFixed(5)}
                    </span>
                  ) : (
                    "—"
                  )
                }
                hint="bukan GPS"
              />
              <Field
                label="Umpan terakhir"
                value={`${formatClock(new Date(generatedAt))} WIB`}
                hint={`${ageSec}s lalu`}
              />
              <Field
                label="Kesegaran"
                value={<Badge variant={freshness.tone}>{freshness.label}</Badge>}
              />
              <Field label="Sumber data" value="GTFS statis PT Transportasi Jakarta" />
              <Field label="Jenis data" value="Simulasi deterministik (bukan GPS resmi)" />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={onFocusOnMap}>
                <Crosshair />
                Pusatkan di peta
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/routes/${encodeURIComponent(vehicle.routeId)}`}>
                  {route ? `Buka rute ${route.shortName}` : "Buka rute"}
                </Link>
              </Button>
            </div>

            <p className="mt-auto flex items-start gap-2 rounded-lg bg-muted px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              Posisi, waktu berhenti, dan pola penumpang dihitung secara deterministik dari data
              halte. Angka ini bukan posisi armada sungguhan dan bukan data GPS resmi TransJakarta.
            </p>
          </>
        ) : (
          <SheetHeader>
            <SheetTitle>Armada tidak ditemukan</SheetTitle>
            <SheetDescription>
              Pilihan sebelumnya sudah tidak ada pada umpan simulasi terbaru.
            </SheetDescription>
          </SheetHeader>
        )}
      </SheetContent>
    </Sheet>
  );
}

export default LiveVehicleDetails;

