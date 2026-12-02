"use client";

import { useMemo } from "react";
import { Info } from "lucide-react";
import { SectionHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState, InlineLoader } from "@/components/common/states";
import { MapView } from "@/components/map/map-view";
import { BusStatusBadge } from "@/components/ops/status-badges";
import { useFleetMapQuery } from "@/hooks/use-ops-api";
import { formatIsoRelative, formatNumber } from "@/lib/utils/format";
import { BUS_TYPE_LABELS } from "@/lib/utils/ops-labels";

/** Map of last reported GPS fixes. Explicitly not a live tracking view. */
export function FleetMapView() {
  const query = useFleetMapQuery();

  const points = query.data?.points ?? [];

  const markers = useMemo(
    () =>
      points.map((point) => ({
        id: point.id,
        lat: point.latitude,
        lng: point.longitude,
        label: point.fleetNumber,
        description: `${BUS_TYPE_LABELS[point.busType]} · laporan ${formatIsoRelative(point.lastLocationAt)}${
          point.stale ? " (kedaluwarsa)" : ""
        }`,
        variant: "bus" as const,
        status: point.status,
        stale: point.stale,
      })),
    [points],
  );

  if (query.isLoading) return <InlineLoader label="Memuat posisi terakhir armada..." />;

  if (query.isError) {
    return (
      <ErrorState
        title="Peta armada tidak dapat dimuat"
        message={query.error instanceof Error ? query.error.message : undefined}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const meta = query.data?.meta;
  const staleCount = points.filter((point) => point.stale).length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card px-3 py-2.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Bus dengan lokasi
          </p>
          <p className="mt-0.5 font-display text-lg font-semibold tabular-nums">
            {formatNumber(points.length)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card px-3 py-2.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Lokasi kedaluwarsa
          </p>
          <p className="mt-0.5 font-display text-lg font-semibold tabular-nums">
            {formatNumber(staleCount)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card px-3 py-2.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Ambang kedaluwarsa
          </p>
          <p className="mt-0.5 font-display text-lg font-semibold tabular-nums">
            {meta ? `${meta.staleThresholdMinutes} menit` : "—"}
          </p>
        </div>
      </div>

      {points.length === 0 ? (
        <EmptyState
          title="Belum ada laporan lokasi"
          description="Posisi armada muncul setelah pengemudi mengirim laporan GPS dari portal pengemudi."
        />
      ) : (
        <MapView
          center={[-6.2, 106.816666]}
          zoom={11}
          markers={markers}
          cluster
          className="h-[26rem]"
        />
      )}

      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        {meta?.disclaimer ??
          "Posisi ini adalah lokasi terakhir yang dilaporkan, bukan pelacakan real-time."}
      </p>

      {points.length > 0 ? (
        <div>
          <SectionHeader
            title="Daftar posisi terakhir"
            description="Diurutkan dari laporan paling baru."
          />
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {points.slice(0, 12).map((point) => (
              <li key={point.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="font-medium">{point.fleetNumber}</span>
                <BusStatusBadge status={point.status} />
                <span className="ml-auto text-right text-[11px] text-muted-foreground">
                  {point.latitude.toFixed(4)}, {point.longitude.toFixed(4)}
                  <span className="block">
                    {point.ageMinutes !== null ? `${point.ageMinutes} menit lalu` : "tanpa waktu"}
                    {point.stale ? " · kedaluwarsa" : ""}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}