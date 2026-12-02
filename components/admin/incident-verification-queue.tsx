"use client";

import { useState } from "react";
import { Search, ShieldCheck } from "lucide-react";
import { PaginationBar } from "@/components/common/pagination-bar";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import {
  IncidentCategoryBadge,
  IncidentSeverityBadge,
  IncidentStatusBadge,
} from "@/components/ops/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebounce } from "@/hooks/use-debounce";
import { useAdminIncidentsQuery } from "@/hooks/use-ops-api";
import { formatDateTime, formatIsoRelative } from "@/lib/utils/format";
import { INCIDENT_STATUS_LABELS } from "@/lib/utils/ops-labels";
import type { IncidentStatus, IncidentSummaryDto } from "@/types/ops";
import { IncidentDetailSheet } from "@/components/admin/incident-detail-sheet";

const PER_PAGE = 15;

const STATUS_FILTERS: ("ALL" | IncidentStatus)[] = [
  "ALL",
  "REPORTED",
  "UNDER_REVIEW",
  "VERIFIED",
  "IN_PROGRESS",
  "RESOLVED",
  "REJECTED",
];

/** Admin incident verification queue with detail sheet. */
export function IncidentVerificationQueue() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ALL" | IncidentStatus>("REPORTED");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const q = useDebounce(search);
  const query = useAdminIncidentsQuery({
    q: q || undefined,
    status: status === "ALL" ? undefined : status,
    page,
    perPage: PER_PAGE,
  });

  const rows = query.data?.items ?? [];
  const meta = query.data?.meta;

  return (
    <div className="space-y-4">
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="incident-search">Cari kode atau deskripsi</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="incident-search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Contoh: INC-2026 atau banjir"
              className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>

        <div className="space-y-1.5 sm:w-52">
          <Label htmlFor="incident-status">Status</Label>
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value as "ALL" | IncidentStatus);
              setPage(1);
            }}
          >
            <SelectTrigger id="incident-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map((value) => (
                <SelectItem key={value} value={value}>
                  {value === "ALL" ? "Semua status" : INCIDENT_STATUS_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {query.isLoading ? <ListSkeleton count={6} /> : null}

      {query.isError ? (
        <ErrorState
          title="Antrean insiden tidak dapat dimuat"
          message={query.error instanceof Error ? query.error.message : undefined}
          onRetry={() => void query.refetch()}
        />
      ) : null}

      {!query.isLoading && !query.isError && rows.length === 0 ? (
        <EmptyState
          title="Tidak ada insiden pada filter ini"
          description="Ubah filter status atau kata kunci untuk melihat laporan lain."
        />
      ) : null}

      <IncidentList rows={rows} onSelect={setSelectedId} />

      {meta ? (
        <PaginationBar
          page={meta.page}
          totalPages={meta.totalPages}
          total={meta.total}
          perPage={meta.perPage}
          onPageChange={setPage}
          busy={query.isFetching}
        />
      ) : null}

      <IncidentDetailSheet
        incidentId={selectedId}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
}

function IncidentList({
  rows,
  onSelect,
}: {
  rows: IncidentSummaryDto[];
  onSelect: (id: string) => void;
}) {
  if (rows.length === 0) return null;

  return (
    <ul className="space-y-3">
      {rows.map((incident) => (
        <li key={incident.id}>
          <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-muted-foreground">{incident.code}</span>
                <IncidentStatusBadge status={incident.status} />
                <IncidentSeverityBadge severity={incident.verifiedSeverity ?? incident.severity} />
                <IncidentCategoryBadge category={incident.category} />
                {incident.publicVisible ? <Badge variant="accent">Publik</Badge> : null}
              </div>

              <p className="text-sm leading-relaxed">{incident.description}</p>

              <p className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                <span>Bus {incident.busFleetNumber ?? "—"}</span>
                <span>Koridor {incident.routeLabel ?? "—"}</span>
                <span>Pelapor {incident.driverName ?? incident.reporterName}</span>
                <span>Terjadi {formatDateTime(incident.occurredAt)}</span>
                <span>Diperbarui {formatIsoRelative(incident.updatedAt)}</span>
                <span>{incident.photoCount} foto</span>
              </p>
            </div>

            <Button
              size="sm"
              variant="outline"
              className="shrink-0"
              onClick={() => onSelect(incident.id)}
            >
              <ShieldCheck className="size-4" /> Tinjau
            </Button>
          </Card>
        </li>
      ))}
    </ul>
  );
}