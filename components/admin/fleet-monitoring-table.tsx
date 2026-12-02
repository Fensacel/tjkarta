"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { PaginationBar } from "@/components/common/pagination-bar";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import { BusStatusBadge, IncidentStatusBadge } from "@/components/ops/status-badges";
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
import { useFleetQuery } from "@/hooks/use-ops-api";
import { formatIsoRelative, minutesBetween } from "@/lib/utils/format";
import { BUS_STATUS_LABELS, BUS_STATUS_ORDER, BUS_TYPE_LABELS } from "@/lib/utils/ops-labels";
import type { FleetRow } from "@/types/ops";

const PER_PAGE = 20;

/** Admin fleet monitoring table: search, status filter, sort and pagination. */
export function FleetMonitoringTable() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [sort, setSort] = useState("fleetNumber");
  const [dir, setDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  const q = useDebounce(search);

  const query = useFleetQuery({
    q: q || undefined,
    status: status === "ALL" ? undefined : status,
    sort,
    dir,
    page,
    perPage: PER_PAGE,
  });

  const rows = query.data?.items ?? [];
  const meta = query.data?.meta;

  return (
    <div className="space-y-4">
      <Card className="flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="fleet-search">Cari</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="fleet-search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Nomor lambung, pelat, atau nama pengemudi"
              className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>

        <div className="space-y-1.5 lg:w-44">
          <Label htmlFor="fleet-status">Status</Label>
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          >
            <SelectTrigger id="fleet-status">
              <SelectValue placeholder="Semua status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua status</SelectItem>
              {BUS_STATUS_ORDER.map((value) => (
                <SelectItem key={value} value={value}>
                  {BUS_STATUS_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5 lg:w-52">
          <Label htmlFor="fleet-sort">Urutkan</Label>
          <Select
            value={`${sort}:${dir}`}
            onValueChange={(value) => {
              const [nextSort, nextDir] = value.split(":");
              setSort(nextSort);
              setDir(nextDir === "desc" ? "desc" : "asc");
            }}
          >
            <SelectTrigger id="fleet-sort">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="fleetNumber:asc">Nomor lambung (A–Z)</SelectItem>
              <SelectItem value="plateNumber:asc">Pelat (A–Z)</SelectItem>
              <SelectItem value="status:asc">Status</SelectItem>
              <SelectItem value="statusUpdatedAt:desc">Status terbaru</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {query.isLoading ? <ListSkeleton count={8} /> : null}

      {query.isError ? (
        <ErrorState
          title="Data armada tidak dapat dimuat"
          message={query.error instanceof Error ? query.error.message : undefined}
          onRetry={() => void query.refetch()}
        />
      ) : null}

      {!query.isLoading && !query.isError && rows.length === 0 ? (
        <EmptyState
          title="Tidak ada bus yang cocok"
          description="Ubah kata kunci atau filter status untuk menampilkan armada lain."
        />
      ) : null}

      <FleetTable rows={rows} busy={query.isFetching} />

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
    </div>
  );
}

/** Presentational fleet table shared with the monitoring page. */
function FleetTable({ rows, busy }: { rows: FleetRow[]; busy: boolean }) {
  if (rows.length === 0) return null;

  return (
    <div className={busy ? "overflow-x-auto opacity-70 transition-opacity" : "overflow-x-auto"}>
      <table className="w-full min-w-[46rem] text-sm">
        <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 text-left font-medium">Bus</th>
            <th scope="col" className="px-3 py-2 text-left font-medium">Status</th>
            <th scope="col" className="px-3 py-2 text-left font-medium">Pengemudi</th>
            <th scope="col" className="px-3 py-2 text-left font-medium">Rute</th>
            <th scope="col" className="px-3 py-2 text-left font-medium">Lokasi terakhir</th>
            <th scope="col" className="px-3 py-2 text-left font-medium">Insiden</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((bus) => (
            <tr key={bus.id} className="hover:bg-muted/40">
              <td className="px-3 py-2.5">
                <div className="flex flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary">{bus.fleetNumber}</Badge>
                    <Badge variant="outline">{BUS_TYPE_LABELS[bus.busType]}</Badge>
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {bus.plateNumber}
                  </span>
                </div>
              </td>
              <td className="px-3 py-2.5">
                <div className="flex flex-col gap-1">
                  <BusStatusBadge status={bus.status} />
                  <span className="text-[11px] text-muted-foreground">
                    {formatIsoRelative(bus.statusUpdatedAt)}
                  </span>
                </div>
              </td>
              <td className="px-3 py-2.5 text-xs">{bus.driverName ?? "—"}</td>
              <td className="px-3 py-2.5 text-xs">{bus.routeLabel ?? "—"}</td>
              <td className="px-3 py-2.5 text-xs">
                {bus.lastLatitude !== null && bus.lastLongitude !== null
                  ? `${bus.lastLatitude.toFixed(4)}, ${bus.lastLongitude.toFixed(4)}`
                  : "Belum dilaporkan"}
                <span className="block text-[11px] text-muted-foreground">
                  {bus.lastLocationAt
                    ? `${minutesBetween(bus.lastLocationAt, new Date()) ?? 0} menit lalu`
                    : "—"}
                </span>
              </td>
              <td className="px-3 py-2.5 text-xs">
                {bus.activeIncident ? (
                  <span className="flex flex-col gap-1">
                    <span className="font-mono text-[11px]">{bus.activeIncident.code}</span>
                    <IncidentStatusBadge status={bus.activeIncident.status} />
                  </span>
                ) : (
                  "—"
                )}
              </td>
              <td className="px-3 py-2.5 text-right">
                <Button asChild size="sm" variant="ghost">
                  <Link href={`/admin/buses/${bus.id}`}>
                    Detail <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}