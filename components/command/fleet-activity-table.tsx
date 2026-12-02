"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronRight, ListFilter, Search } from "lucide-react";
import { PaginationBar } from "@/components/common/pagination-bar";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import {
  BusStatusBadge,
  IncidentStatusBadge,
  MaintenanceStatusBadge,
} from "@/components/ops/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useDebounce } from "@/hooks/use-debounce";
import { useActivityQuery } from "@/hooks/use-ops-api";
import { formatClock, formatIsoRelative } from "@/lib/utils/format";
import { BUS_STATUS_ORDER } from "@/lib/utils/ops-labels";
import { cn } from "@/lib/utils/cn";
import type {
  ActivityRow,
  BusStatus,
  IncidentStatus,
  MaintenanceStatus,
} from "@/types/ops";

const PER_PAGE = 10;

const TYPE_FILTERS = [
  { value: "ALL", label: "Semua" },
  { value: "STATUS", label: "Status bus" },
  { value: "INCIDENT", label: "Insiden" },
  { value: "MAINTENANCE", label: "Perawatan" },
  { value: "ENERGY", label: "Energi" },
] as const;

type SortKey = "time" | "vehicle" | "activity" | "status";

const COLUMNS: { key: SortKey; label: string; className?: string }[] = [
  { key: "time", label: "Waktu", className: "w-28" },
  { key: "vehicle", label: "Kendaraan", className: "w-32" },
  { key: "activity", label: "Aktivitas" },
  { key: "status", label: "Status", className: "w-40" },
];

/** Status badge that matches the record that produced the row. */
function ActivityStatus({ row }: { row: ActivityRow }) {
  if (row.kind === "STATUS" && (BUS_STATUS_ORDER as string[]).includes(row.status)) {
    return <BusStatusBadge status={row.status as BusStatus} />;
  }
  if (row.kind === "INCIDENT") {
    return <IncidentStatusBadge status={row.status as IncidentStatus} />;
  }
  if (row.kind === "MAINTENANCE") {
    return <MaintenanceStatusBadge status={row.status as MaintenanceStatus} />;
  }
  if (row.kind === "ENERGY") {
    return (
      <Badge variant={row.tone}>
        {row.status === "COMPLETED" ? "Selesai" : "Berlangsung"}
      </Badge>
    );
  }
  return <Badge variant={row.tone}>{row.status}</Badge>;
}

/** Fleet activity table props. */
export interface FleetActivityTableProps {
  /**
   * The feed is served by an administrator endpoint. When the current session
   * may not read it, the table renders a permission notice instead of calling.
   */
  enabled?: boolean;
  /** Compact layout for the dashboard; the history page uses the full one. */
  compact?: boolean;
  className?: string;
}

/**
 * Fleet activity table.
 *
 * Rows are read from the operational database (bus status reports, incidents,
 * maintenance records, refuelling/charging logs). Sorting, filtering and
 * pagination all run server side, so the table stays correct as data grows.
 */
export function FleetActivityTable({
  enabled = true,
  compact = false,
  className,
}: FleetActivityTableProps) {
  const [type, setType] = React.useState<string>("ALL");
  const [sort, setSort] = React.useState<SortKey>("time");
  const [dir, setDir] = React.useState<"asc" | "desc">("desc");
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const q = useDebounce(search, 300);

  const query = useActivityQuery({
    enabled,
    q: q.trim() || undefined,
    type,
    sort,
    dir,
    page,
    perPage: PER_PAGE,
  });

  const rows = query.data?.items ?? [];
  const meta = query.data?.meta;

  function toggleSort(key: SortKey) {
    if (sort === key) {
      setDir((previous) => (previous === "asc" ? "desc" : "asc"));
    } else {
      setSort(key);
      setDir(key === "time" ? "desc" : "asc");
    }
    setPage(1);
  }

  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-display text-title-md">Aktivitas armada</h2>
          <p className="text-[11px] text-muted-foreground">
            Pembaruan status, insiden, perawatan, dan pengisian energi dari basis data operasional.
          </p>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Cari armada atau aktivitas"
              aria-label="Cari aktivitas armada"
              className="h-8 w-44 rounded-lg border border-input bg-card pl-8 pr-2 text-xs placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-56"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto">
            <ListFilter className="size-3.5 shrink-0 text-muted-foreground" />
            {TYPE_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                aria-pressed={type === filter.value}
                onClick={() => {
                  setType(filter.value);
                  setPage(1);
                }}
                className={cn(
                  "shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                  type === filter.value
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      {!enabled ? (
        <p className="px-4 py-8 text-center text-xs text-muted-foreground">
          Aktivitas armada hanya tersedia untuk akun administrator. Masuk dengan akun petugas untuk
          melihat catatan operasional.
        </p>
      ) : query.isLoading ? (
        <div className="p-4">
          <ListSkeleton count={compact ? 5 : 8} />
        </div>
      ) : query.isError ? (
        <div className="p-4">
          <ErrorState
            title="Aktivitas tidak dapat dimuat"
            message={query.error instanceof Error ? query.error.message : undefined}
            onRetry={() => void query.refetch()}
          />
        </div>
      ) : rows.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title="Belum ada aktivitas"
            description="Aktivitas muncul setelah pengemudi atau administrator memperbarui status bus, melaporkan insiden, atau menjadwalkan perawatan."
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm">
            <caption className="sr-only">
              Aktivitas armada terbaru, dapat diurutkan per kolom.
            </caption>
            <thead className="bg-muted/50 text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                {COLUMNS.map((column) => {
                  const active = sort === column.key;
                  return (
                    <th
                      key={column.key}
                      scope="col"
                      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}
                      className={cn("px-3 py-2 text-left font-medium", column.className)}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(column.key)}
                        className={cn(
                          "inline-flex items-center gap-1 transition-colors hover:text-foreground",
                          active && "text-foreground",
                        )}
                      >
                        {column.label}
                        {active ? (
                          dir === "asc" ? (
                            <ArrowUp className="size-3" />
                          ) : (
                            <ArrowDown className="size-3" />
                          )
                        ) : null}
                      </button>
                    </th>
                  );
                })}
                <th scope="col" className="w-24 px-3 py-2 text-left font-medium">
                  Rute
                </th>
                <th scope="col" className="w-10 px-2 py-2">
                  <span className="sr-only">Buka</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.id} className="transition-colors hover:bg-muted/40">
                  <td className="whitespace-nowrap px-3 py-2 align-top">
                    <span className="font-mono text-mono-md tabular-nums">
                      {formatClock(row.at)}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {formatIsoRelative(row.at)}
                    </span>
                  </td>
                  <td className="px-3 py-2 align-top">
                    {row.href ? (
                      <Link
                        href={row.href}
                        className="font-mono text-mono-md tabular-nums underline-offset-2 hover:underline"
                      >
                        {row.vehicle}
                      </Link>
                    ) : (
                      <span className="font-mono text-mono-md tabular-nums">{row.vehicle}</span>
                    )}
                    {row.detail ? (
                      <span className="block max-w-[18rem] truncate text-[11px] text-muted-foreground">
                        {row.detail}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2 align-top text-xs">
                    <span className="block">{row.activity}</span>
                    <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      {row.kind === "STATUS"
                        ? "Laporan status"
                        : row.kind === "INCIDENT"
                          ? "Insiden"
                          : row.kind === "MAINTENANCE"
                            ? "Perawatan"
                            : "Energi"}
                    </span>
                  </td>
                  <td className="px-3 py-2 align-top">
                    <ActivityStatus row={row} />
                  </td>
                  <td className="px-3 py-2 align-top text-xs text-muted-foreground">
                    {row.route ?? "—"}
                  </td>
                  <td className="px-2 py-2 align-top text-right">
                    {row.href ? (
                      <Button asChild variant="ghost" size="icon-sm">
                        <Link href={row.href} aria-label={`Buka ${row.vehicle}`}>
                          <ChevronRight className="size-4" />
                        </Link>
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {enabled && meta && meta.total > 0 ? (
        <div className="px-4 pb-3">
          <PaginationBar
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            perPage={meta.perPage}
            onPageChange={setPage}
            busy={query.isFetching}
          />
        </div>
      ) : null}
    </Card>
  );
}

export default FleetActivityTable;