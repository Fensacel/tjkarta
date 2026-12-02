"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ErrorState, InlineLoader } from "@/components/common/states";
import { BusStatusBadge } from "@/components/ops/status-badges";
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
import { Switch } from "@/components/ui/switch";
import { opsKeys, useBusDetailQuery, usePatchMutation } from "@/hooks/use-ops-api";
import { ClientApiError } from "@/lib/api/fetcher";
import { formatDateTime, formatIsoRelative } from "@/lib/utils/format";
import { BUS_STATUS_LABELS, BUS_STATUS_ORDER, BUS_TYPE_LABELS } from "@/lib/utils/ops-labels";
import type { BusDetailDto, BusStatus } from "@/types/ops";
import { BusHistory } from "@/components/admin/bus-history";
import { BusEditCard } from "@/components/admin/bus-edit-card";

/** Administrative bus detail with history and inline status editing. */
export function BusDetailView({ busId }: { busId: string }) {
  const query = useBusDetailQuery(busId);

  if (query.isLoading) return <InlineLoader label="Memuat detail bus..." />;

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Bus tidak dapat dimuat"
        message={query.error instanceof Error ? query.error.message : undefined}
        onRetry={() => void query.refetch()}
      />
    );
  }

  return <BusDetailBody detail={query.data} />;
}

function BusDetailBody({ detail }: { detail: BusDetailDto }) {
  const bus = detail.bus;

  const [status, setStatus] = useState<BusStatus>(bus.status);
  const [statusNote, setStatusNote] = useState(bus.statusNote ?? "");
  const [active, setActive] = useState(bus.active);
  const [isPublicStatus, setPublicStatus] = useState(bus.isPublicStatus);

  const mutation = usePatchMutation<BusDetailDto>(
    `/api/admin/buses/${encodeURIComponent(bus.id)}`,
    [opsKeys.bus(bus.id), ["ops", "fleet"], opsKeys.buses, opsKeys.adminStats],
  );

  async function save(body: Record<string, unknown>, message: string) {
    try {
      await mutation.mutateAsync(body);
      toast.success(message);
    } catch (error) {
      toast.error(
        error instanceof ClientApiError ? error.message : "Perubahan gagal disimpan.",
      );
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild size="sm" variant="ghost">
          <Link href="/admin/buses">
            <ArrowLeft className="size-4" /> Daftar bus
          </Link>
        </Button>
        <Badge variant="secondary">{bus.fleetNumber}</Badge>
        <BusStatusBadge status={bus.status} />
        <Badge variant="outline">{BUS_TYPE_LABELS[bus.busType]}</Badge>
        {bus.isDemoRecord ? <Badge variant="muted">Data demonstrasi</Badge> : null}
      </div>

      <Card className="space-y-2 p-4 text-sm">
        <dl className="grid gap-2 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Pelat</dt>
            <dd className="font-mono">{bus.plateNumber}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Kapasitas</dt>
            <dd>{bus.capacity ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Rute aktif</dt>
            <dd>{detail.routeLabel ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Status terakhir</dt>
            <dd>{formatDateTime(bus.statusUpdatedAt)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Lokasi terakhir</dt>
            <dd>
              {bus.lastLatitude !== null && bus.lastLongitude !== null
                ? `${bus.lastLatitude.toFixed(5)}, ${bus.lastLongitude.toFixed(5)}`
                : "Belum dilaporkan"}{" "}
              · {formatIsoRelative(bus.lastLocationAt)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Pengemudi</dt>
            <dd>
              {detail.assignedDrivers.length > 0
                ? detail.assignedDrivers.map((driver) => driver.name).join(", ")
                : "Belum ada"}
            </dd>
          </div>
        </dl>
        {bus.statusNote ? (
          <p className="text-xs text-muted-foreground">{bus.statusNote}</p>
        ) : null}
      </Card>

      <BusEditCard
        status={status}
        statusNote={statusNote}
        active={active}
        isPublicStatus={isPublicStatus}
        busy={mutation.isPending}
        onStatusChange={setStatus}
        onNoteChange={setStatusNote}
        onActiveChange={setActive}
        onPublicChange={setPublicStatus}
        onSaveStatus={() => void save({ status, statusNote: statusNote || null }, "Status bus diperbarui.")}
        onSaveSettings={() =>
          void save({ active, isPublicStatus }, "Pengaturan bus diperbarui.")
        }
      />

      <BusHistory detail={detail} />
    </div>
  );
}