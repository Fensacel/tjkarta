"use client";

import { CalendarClock, Camera, MapPin } from "lucide-react";
import { EmptyState, InlineLoader } from "@/components/common/states";
import {
  IncidentCategoryBadge,
  IncidentSeverityBadge,
  IncidentStatusBadge,
} from "@/components/ops/status-badges";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIncidentDetailQuery } from "@/hooks/use-ops-api";
import { formatDateTime } from "@/lib/utils/format";
import { INCIDENT_CATEGORY_LABELS, INCIDENT_SEVERITY_LABELS, INCIDENT_STATUS_LABELS } from "@/lib/utils/ops-labels";
import type { IncidentDetailDto } from "@/types/ops";
import { IncidentActionPanel } from "@/components/admin/incident-action-panel";

/** Read-and-act sheet for a single incident. */
export function IncidentDetailSheet({
  incidentId,
  onClose,
}: {
  incidentId: string | null;
  onClose: () => void;
}) {
  const detail = useIncidentDetailQuery(incidentId);

  return (
    <Sheet
      open={Boolean(incidentId)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent side="right" className="tj-scroll w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>Tinjau laporan insiden</SheetTitle>
          <SheetDescription>
            Verifikasi, ubah status, atau tugaskan supervisor. Setiap aksi tercatat di jejak audit.
          </SheetDescription>
        </SheetHeader>

        {detail.isLoading ? <InlineLoader label="Memuat detail insiden..." /> : null}

        {detail.isError ? (
          <EmptyState
            title="Detail tidak dapat dimuat"
            description={detail.error instanceof Error ? detail.error.message : undefined}
          />
        ) : null}

        {detail.data ? <IncidentDetailBody detail={detail.data} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function IncidentDetailBody({ detail }: { detail: IncidentDetailDto }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs text-muted-foreground">{detail.code}</span>
        <IncidentStatusBadge status={detail.status} />
        <IncidentSeverityBadge severity={detail.verifiedSeverity ?? detail.severity} />
        <IncidentCategoryBadge category={detail.category} />
      </div>

      <p className="text-sm leading-relaxed">{detail.description}</p>

      <dl className="grid gap-2 rounded-xl border border-border p-3 text-xs sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Pelapor</dt>
          <dd>{detail.driverName ?? detail.reporterName}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Supervisor</dt>
          <dd>{detail.supervisorName ?? "Belum ditugaskan"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Bus / koridor</dt>
          <dd>
            {detail.busFleetNumber ?? "—"} · {detail.routeLabel ?? "—"}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Kategori</dt>
          <dd>{INCIDENT_CATEGORY_LABELS[detail.category]}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Terjadi</dt>
          <dd>{formatDateTime(detail.occurredAt)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Perkiraan durasi</dt>
          <dd>
            {detail.estimatedDurationMinutes
              ? `${detail.estimatedDurationMinutes} menit`
              : "Belum ditetapkan"}
          </dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <MapPin className="size-3.5" />
          {detail.latitude !== null && detail.longitude !== null
            ? `${detail.latitude.toFixed(5)}, ${detail.longitude.toFixed(5)}`
            : "Tanpa koordinat"}
        </span>
        <span className="inline-flex items-center gap-1">
          <Camera className="size-3.5" /> {detail.photoUrls.length} foto
        </span>
        <span className="inline-flex items-center gap-1">
          <CalendarClock className="size-3.5" /> Dilaporkan {formatDateTime(detail.createdAt)}
        </span>
      </div>

      {detail.photoUrls.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {detail.photoUrls.map((url) => (
            <li key={url}>
              <a
                href={url}
                target="_blank"
                rel="noreferrer noopener"
                className="block rounded-xl border border-border p-2 text-[11px] hover:bg-muted"
              >
                {url.replace("/uploads/", "")}
              </a>
            </li>
          ))}
        </ul>
      ) : null}

      {detail.affectedBuses.length > 0 || detail.affectedRoutes.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs font-medium">Dampak operasional</p>
          <div className="flex flex-wrap gap-1.5">
            {detail.affectedBuses.map((bus) => (
              <Badge key={bus.id} variant="secondary">
                {bus.fleetNumber}
              </Badge>
            ))}
            {detail.affectedRoutes.map((route) => (
              <Badge key={route.id} variant="outline">
                {route.shortName} · {route.longName}
              </Badge>
            ))}
          </div>
        </div>
      ) : null}

      {detail.resolutionNote ? (
        <p className="rounded-xl border border-emerald-300/50 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
          <strong className="font-semibold">Catatan penyelesaian: </strong>
          {detail.resolutionNote}
        </p>
      ) : null}

      <IncidentTimeline detail={detail} />
      <IncidentActionPanel detail={detail} />
    </div>
  );
}

function IncidentTimeline({ detail }: { detail: IncidentDetailDto }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium">Riwayat penanganan ({detail.updates.length})</p>

      {detail.updates.length === 0 ? (
        <p className="text-xs text-muted-foreground">Belum ada pembaruan.</p>
      ) : (
        <ol className="space-y-2">
          {detail.updates.map((update) => (
            <li key={update.id} className="rounded-xl border border-border px-3 py-2 text-xs">
              <p className="flex flex-wrap items-center gap-2">
                <Badge variant="muted" className="font-mono text-[10px]">
                  {update.kind}
                </Badge>
                <span className="font-medium">{update.authorName}</span>
                {update.internal ? <Badge variant="outline">Internal</Badge> : null}
                <span className="ml-auto text-muted-foreground">
                  {formatDateTime(update.createdAt)}
                </span>
              </p>

              {update.note ? (
                <p className="mt-1 leading-relaxed text-muted-foreground">{update.note}</p>
              ) : null}

              {update.toStatus ? (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Status {update.fromStatus ? INCIDENT_STATUS_LABELS[update.fromStatus] : "—"} →{" "}
                  {INCIDENT_STATUS_LABELS[update.toStatus]}
                </p>
              ) : null}

              {update.toSeverity ? (
                <p className="text-[11px] text-muted-foreground">
                  Keparahan{" "}
                  {update.fromSeverity ? INCIDENT_SEVERITY_LABELS[update.fromSeverity] : "—"} →{" "}
                  {INCIDENT_SEVERITY_LABELS[update.toSeverity]}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}