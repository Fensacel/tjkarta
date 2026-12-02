"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { SectionHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import {
  DataProvenanceNote,
  IncidentCategoryBadge,
  IncidentSeverityBadge,
  IncidentStatusBadge,
} from "@/components/ops/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { usePublicIncidentsQuery } from "@/hooks/use-ops-api";
import { formatDateTime, formatIsoRelative } from "@/lib/utils/format";
import { INCIDENT_WARNINGS } from "@/lib/utils/ops-labels";
import type { IncidentStatus } from "@/types/ops";

const FILTERS: { value: "ALL" | IncidentStatus; label: string }[] = [
  { value: "ALL", label: "Semua" },
  { value: "VERIFIED", label: "Terverifikasi" },
  { value: "IN_PROGRESS", label: "Ditangani" },
  { value: "RESOLVED", label: "Selesai" },
];

/** Passenger-facing incident board: verified, publicly visible reports only. */
export function IncidentBoard() {
  const query = usePublicIncidentsQuery();
  const [filter, setFilter] = useState<"ALL" | IncidentStatus>("ALL");

  if (query.isLoading) return <ListSkeleton count={5} />;

  if (query.isError) {
    return (
      <ErrorState
        title="Gagal memuat informasi gangguan"
        message={query.error instanceof Error ? query.error.message : undefined}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const incidents = query.data ?? [];
  const visible = filter === "ALL" ? incidents : incidents.filter((item) => item.status === filter);
  const active = incidents.filter((item) => item.status !== "RESOLVED").length;

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Gangguan layanan terverifikasi"
        description={`${active} gangguan masih berlangsung dari ${incidents.length} laporan publik terakhir.`}
      />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((option) => (
          <Button
            key={option.value}
            size="sm"
            variant={filter === option.value ? "default" : "outline"}
            onClick={() => setFilter(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="Tidak ada gangguan layanan"
          description="Belum ada laporan terverifikasi yang dipublikasikan untuk filter ini. Kondisi jaringan dilaporkan normal."
        />
      ) : (
        <ul className="space-y-3">
          {visible.map((incident) => (
            <li key={incident.id}>
              <Card className="p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">{incident.code}</span>
                  <IncidentStatusBadge status={incident.status} />
                  <IncidentSeverityBadge severity={incident.severity} />
                  <IncidentCategoryBadge category={incident.category} />
                </div>

                <p className="mt-2 flex items-start gap-2 text-sm leading-relaxed">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-500" />
                  {INCIDENT_WARNINGS[incident.category]}
                </p>

                <p className="mt-2 text-sm text-muted-foreground">{incident.description}</p>

                <dl className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                  <div>
                    <dt className="font-medium text-foreground">Koridor</dt>
                    <dd>{incident.routeLabel ?? "Seluruh jaringan"}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-foreground">Terjadi</dt>
                    <dd>{formatDateTime(incident.occurredAt)}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-foreground">Diperbarui</dt>
                    <dd>{formatIsoRelative(incident.updatedAt)}</dd>
                  </div>
                </dl>

                {incident.status === "RESOLVED" && incident.resolvedAt ? (
                  <Badge variant="muted" className="mt-3">
                    Selesai {formatIsoRelative(incident.resolvedAt)}
                  </Badge>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      )}

      <DataProvenanceNote className="rounded-2xl border border-border bg-muted/40 px-4 py-3 text-xs leading-relaxed text-muted-foreground" />
    </div>
  );
}