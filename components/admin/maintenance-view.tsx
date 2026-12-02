"use client";

import { useState } from "react";
import { Loader2, Plus, Search, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PaginationBar } from "@/components/common/pagination-bar";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import { MaintenanceStatusBadge } from "@/components/ops/status-badges";
import { Badge } from "@/components/ui/badge";
import { useDebounce } from "@/hooks/use-debounce";
import { opsKeys, useMaintenanceQuery, usePatchMutation } from "@/hooks/use-ops-api";
import { ClientApiError } from "@/lib/api/fetcher";
import { formatDateTime } from "@/lib/utils/format";
import {
  MAINTENANCE_CATEGORY_LABELS,
  MAINTENANCE_KIND_LABELS,
  VEHICLE_CONDITION_LABELS,
} from "@/lib/utils/ops-labels";
import type { MaintenanceDto, MaintenanceStatus } from "@/types/ops";
import { MaintenanceCreateForm } from "@/components/admin/maintenance-create-form";

const PER_PAGE = 15;

const STATUS_OPTIONS = [
  { value: "ALL", label: "Semua" },
  { value: "PLANNED", label: "Direncanakan" },
  { value: "IN_PROGRESS", label: "Dikerjakan" },
  { value: "COMPLETED", label: "Selesai" },
  { value: "CANCELLED", label: "Dibatalkan" },
  { value: "SCHEDULED", label: "Terjadwal" },
  { value: "UNSCHEDULED", label: "Tidak terjadwal" },
];

/** Maintenance and repair register with inline status progression. */
export function MaintenanceView() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);

  const q = useDebounce(search);
  const query = useMaintenanceQuery({
    q: q || undefined,
    status: status === "ALL" ? undefined : status,
    page,
    perPage: PER_PAGE,
  });

  const rows = query.data?.items ?? [];
  const meta = query.data?.meta;

  return (
    <div className="space-y-4">
      <Card className="flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="maintenance-search">Cari</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="maintenance-search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Nomor lambung atau catatan"
              className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>

        <div className="space-y-1.5 lg:w-52">
          <Label htmlFor="maintenance-status">Status</Label>
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          >
            <SelectTrigger id="maintenance-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button onClick={() => setCreating((value) => !value)}>
          <Plus className="size-4" />
          {creating ? "Tutup formulir" : "Jadwalkan perawatan"}
        </Button>
      </Card>

      {creating ? (
        <MaintenanceCreateForm
          onDone={() => {
            setCreating(false);
            setPage(1);
            void query.refetch();
          }}
        />
      ) : null}

      {query.isLoading ? <ListSkeleton count={6} /> : null}

      {query.isError ? (
        <ErrorState
          title="Catatan perawatan tidak dapat dimuat"
          message={query.error instanceof Error ? query.error.message : undefined}
          onRetry={() => void query.refetch()}
        />
      ) : null}

      {!query.isLoading && !query.isError && rows.length === 0 ? (
        <EmptyState
          title="Belum ada catatan perawatan"
          description="Jadwalkan perawatan rutin atau catat perbaikan tak terjadwal."
        />
      ) : null}

      <MaintenanceList rows={rows} />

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

function MaintenanceList({ rows }: { rows: MaintenanceDto[] }) {
  const mutation = usePatchMutation<MaintenanceDto>("/api/admin/maintenance", [
    ["ops", "maintenance"],
    opsKeys.adminStats,
  ]);

  async function progress(id: string, status: MaintenanceStatus) {
    try {
      await mutation.mutateAsync({ id, status });
      toast.success("Status perawatan diperbarui.");
    } catch (error) {
      toast.error(
        error instanceof ClientApiError ? error.message : "Gagal memperbarui perawatan.",
      );
    }
  }

  if (rows.length === 0) return null;

  const busy = mutation.isPending;

  return (
    <ul className="space-y-3">
      {rows.map((record) => (
        <li key={record.id}>
          <Card className="space-y-2 p-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{record.fleetNumber}</Badge>
              <MaintenanceStatusBadge status={record.status} />
              <Badge variant="outline">{MAINTENANCE_KIND_LABELS[record.kind]}</Badge>
              <span className="text-xs text-muted-foreground">
                {MAINTENANCE_CATEGORY_LABELS[record.category]}
              </span>
              {record.condition ? (
                <Badge variant="muted">{VEHICLE_CONDITION_LABELS[record.condition]}</Badge>
              ) : null}
            </div>

            <p className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
              <span>Jadwal {formatDateTime(record.scheduledFor)}</span>
              <span>Mulai {formatDateTime(record.startedAt)}</span>
              <span>Selesai {formatDateTime(record.completedAt)}</span>
              <span>
                Odometer {record.odometerKm !== null ? `${record.odometerKm} km` : "—"}
              </span>
              <span>Dibuat {record.createdByName}</span>
            </p>

            {record.notes ? <p className="text-xs">{record.notes}</p> : null}

            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                size="sm"
                variant="outline"
                disabled={busy || record.status === "IN_PROGRESS" || record.status === "COMPLETED"}
                onClick={() => void progress(record.id, "IN_PROGRESS")}
              >
                <Wrench className="size-3.5" /> Mulai
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy || record.status === "COMPLETED"}
                onClick={() => void progress(record.id, "COMPLETED")}
              >
                Selesaikan
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy || record.status === "COMPLETED" || record.status === "CANCELLED"}
                onClick={() => void progress(record.id, "CANCELLED")}
              >
                Batalkan
              </Button>
              {busy ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" /> Menyimpan...
                </span>
              ) : null}
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}