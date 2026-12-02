"use client";

import Link from "next/link";
import {
  ArrowLeftRight,
  BusFront,
  Crosshair,
  ExternalLink,
  Info,
  MousePointerClick,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RouteBadge } from "@/components/common/route-badge";
import { cn } from "@/lib/utils/cn";
import { formatClock, formatDistance, formatMinutes } from "@/lib/utils/format";
import { directionLabel, occupancyTone } from "@/lib/utils/live-filter";
import { routeColor } from "@/lib/utils/route-color";
import type { VehicleProjection } from "@/lib/utils/live-sim";
import type { LiveRoute, LiveVehicle } from "@/types/transjakarta";

export interface SelectedVehicleCardProps {
  vehicle: LiveVehicle | null;
  route: LiveRoute | undefined;
  /** Latest projection published by the map layer, when the vehicle is drawn. */
  projection: VehicleProjection | null;
  /** Halte names of the corridor the vehicle runs on. */
  corridorStopNames: string[];
  /** Epoch ms the simulated snapshot was planned for. */
  generatedAt: number;
  /** Wall clock refreshed by the dashboard ticker. */
  now: number;
  onFocusOnMap: () => void;
  className?: string;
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
      <span className="w-28 shrink-0 text-[11px] uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="min-w-0 flex-1 text-sm font-medium">{value}</span>
      {hint ? <span className="shrink-0 text-[11px] text-muted-foreground">{hint}</span> : null}
    </div>
  );
}

/** Empty state shown before a bus is picked on the map. */
export function NoVehicleSelected({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card/60 px-6 py-10 text-center",
        className,
      )}
    >
      <span className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
        <MousePointerClick className="size-5" />
      </span>
      <div className="space-y-1">
        <p className="font-display text-sm font-semibold">Belum ada armada dipilih</p>
        <p className="mx-auto max-w-xs text-xs leading-relaxed text-muted-foreground">
          Pilih salah satu bus pada peta untuk melihat koridor, arah, kecepatan simulasi, dan halte
          berikutnya. Klik area kosong peta untuk membatalkan pilihan.
        </p>
      </div>
    </div>
  );
}
export function SelectedVehicleCard({
  vehicle,
  route,
  projection,
  corridorStopNames,
  generatedAt,
  now,
  onFocusOnMap,
  className,
}: SelectedVehicleCardProps) {
  if (!vehicle) return <NoVehicleSelected className={className} />;

  const ageSec = Math.max(0, Math.round((now - generatedAt) / 1000));
  const freshness =
    ageSec <= 30
      ? { label: "Segar", variant: "success" as const }
      : ageSec <= 120
        ? { label: "Tertunda", variant: "warning" as const }
        : { label: "Basi", variant: "muted" as const };
  const speedKph = Math.round(vehicle.speedMps * 3.6);
  const nextStopName = projection ? corridorStopNames[projection.nextStopIndex] : undefined;
  const etaSec = projection?.nextStopEtaSec ?? null;

  return (
    <div className={className}>
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-card">
        <div className="flex items-start gap-3">
          <span
            className="grid size-10 shrink-0 place-items-center rounded-xl text-white"
            style={{ backgroundColor: routeColor(vehicle.color) }}
          >
            <BusFront className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="tj-label">Armada terpilih</p>
            <p className="truncate font-mono text-title-lg tabular-nums">{vehicle.plate}</p>
            <p className="flex flex-wrap items-center gap-1.5 pt-1">
              <RouteBadge
                shortName={vehicle.shortName}
                color={vehicle.color}
                textColor={route?.textColor}
                size="sm"
              />
              <Badge variant={freshness.variant}>{freshness.label}</Badge>
              <Badge variant={occupancyTone(vehicle.occupancyLabel)}>
                {vehicle.occupancyLabel}
              </Badge>
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-background/40 px-3 py-1">
          <Field
            label="Koridor"
            value={route ? `${route.shortName} · ${route.longName}` : vehicle.shortName}
            hint={vehicle.service}
          />
          <Field
            label="Arah"
            value={
              <span className="inline-flex items-center gap-1.5">
                <ArrowLeftRight className="size-3.5 text-muted-foreground" />
                {directionLabel(vehicle.direction)}
              </span>
            }
          />
          <Field label="Kecepatan" value={`${speedKph} km/jam`} hint="rencana simulasi" />
          <Field
            label="Halte berikutnya"
            value={nextStopName ?? "—"}
            hint={projection ? formatDistance(projection.nextStopAheadM) : undefined}
          />
          <Field
            label="Estimasi tiba"
            value={
              etaSec === null || etaSec === undefined
                ? "Tidak dihitung"
                : `± ${formatMinutes(etaSec / 60)}`
            }
            hint="dari kecepatan simulasi"
          />
          <Field
            label="Posisi"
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
            label="Umpan simulasi"
            value={`${formatClock(new Date(generatedAt))} WIB`}
            hint={`${ageSec}s lalu`}
          />
          <Field label="Sumber data" value="GTFS statis PT Transportasi Jakarta" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={onFocusOnMap}>
            <Crosshair />
            Pusatkan di peta
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href={`/routes/${encodeURIComponent(vehicle.routeId)}`}>
              Buka rute
              <ExternalLink className="size-3.5" />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="ml-auto">
            <Link href="/live">Peta langsung</Link>
          </Button>
        </div>

        <p className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          Posisi dihitung dari jadwal statis dengan fase dan kecepatan deterministik. Bukan posisi
          armada sungguhan dan bukan data GPS resmi TransJakarta.
        </p>
      </div>
    </div>
  );
}

export default SelectedVehicleCard;
