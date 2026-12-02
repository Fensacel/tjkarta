"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import { SectionHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import { BusStatusBadge, DataProvenanceNote } from "@/components/ops/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePublicFleetQuery } from "@/hooks/use-ops-api";
import { formatIsoRelative } from "@/lib/utils/format";
import { BUS_STATUS_LABELS, BUS_TYPE_LABELS } from "@/lib/utils/ops-labels";
import type { BusStatus } from "@/types/ops";

const STATUS_FILTERS: ("ALL" | BusStatus)[] = [
  "ALL",
  "IN_SERVICE",
  "RESTING",
  "REFUELING",
  "CHARGING",
  "MAINTENANCE",
  "BREAKDOWN",
  "OUT_OF_SERVICE",
];

/** Passenger-facing fleet status list. Statuses only, never live positions. */
export function FleetStatusBoard() {
  const query = usePublicFleetQuery();
  const [filter, setFilter] = useState<"ALL" | BusStatus>("ALL");

  if (query.isLoading) return <ListSkeleton count={6} />;

  if (query.isError) {
    return (
      <ErrorState
        title="Gagal memuat status armada"
        message={query.error instanceof Error ? query.error.message : undefined}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const fleet = query.data ?? [];
  const visible = filter === "ALL" ? fleet : fleet.filter((bus) => bus.status === filter);

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Armada yang statusnya dibuka untuk umum"
        description={`${fleet.length} bus dilaporkan operator dengan status publik aktif.`}
      />

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((option) => (
          <Button
            key={option}
            size="sm"
            variant={filter === option ? "default" : "outline"}
            onClick={() => setFilter(option)}
          >
            {option === "ALL" ? "Semua" : BUS_STATUS_LABELS[option]}
          </Button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="Tidak ada bus pada filter ini"
          description="Operator belum mempublikasikan status bus yang cocok dengan filter yang dipilih."
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((bus) => (
            <li
              key={bus.id}
              className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{bus.fleetNumber}</Badge>
                <BusStatusBadge status={bus.status} />
              </div>

              <p className="text-xs text-muted-foreground">
                {BUS_TYPE_LABELS[bus.busType]} · {bus.routeLabel ?? "Belum ada rute aktif"}
              </p>

              {bus.statusNote ? (
                <p className="text-xs leading-relaxed">{bus.statusNote}</p>
              ) : null}

              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <MapPin className="size-3" />
                {bus.latitude !== null && bus.longitude !== null
                  ? `Lokasi terakhir ${formatIsoRelative(bus.lastLocationAt)}`
                  : "Belum ada laporan lokasi"}
              </p>

              <p className="text-[11px] text-muted-foreground">
                Status diperbarui {formatIsoRelative(bus.statusUpdatedAt)}
              </p>
            </li>
          ))}
        </ul>
      )}

      <DataProvenanceNote className="rounded-2xl border border-border bg-muted/40 px-4 py-3 text-xs leading-relaxed text-muted-foreground" />
    </div>
  );
}