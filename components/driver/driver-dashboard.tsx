"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Gauge,
  History,
  Loader2,
  MapPin,
  PlayCircle,
  Square,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { ErrorState, InlineLoader } from "@/components/common/states";
import {
  BusStatusBadge,
  IncidentSeverityBadge,
  IncidentStatusBadge,
} from "@/components/ops/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useGeolocation } from "@/hooks/use-geolocation";
import {
  opsKeys,
  useDriverIncidentsQuery,
  useDriverOverviewQuery,
  usePostMutation,
} from "@/hooks/use-ops-api";
import { ClientApiError } from "@/lib/api/fetcher";
import {
  BUS_TYPE_LABELS,
  INCIDENT_CATEGORY_LABELS,
  INCIDENT_STATUS_LABELS,
} from "@/lib/utils/ops-labels";
import { formatDateTime, formatIsoRelative, formatMinutes } from "@/lib/utils/format";

function errorMessage(error: unknown) {
  if (error instanceof ClientApiError) return error.message;
  return "Terjadi kesalahan. Coba lagi.";
}

function QuickAction({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 text-sm font-medium transition-colors hover:bg-muted"
    >
      <span className="grid size-9 place-items-center rounded-xl bg-muted text-muted-foreground">
        {icon}
      </span>
      <span className="min-w-0 flex-1">{label}</span>
      <ArrowRight className="size-4 text-muted-foreground" />
    </Link>
  );
}

/** Mobile-first driver dashboard: assignment, shift control and status report. */
export function DriverDashboard() {
  const overview = useDriverOverviewQuery();
  const incidents = useDriverIncidentsQuery();
  const geolocation = useGeolocation();
  const [note, setNote] = React.useState("");
  const [pendingAction, setPendingAction] = React.useState<"start" | "end" | "location" | null>(
    null,
  );

  const shift = usePostMutation<{ action: string }>("/api/driver/shift", [
    opsKeys.driverOverview,
    opsKeys.driverHistory,
  ]);
  const location = usePostMutation("/api/driver/location", [opsKeys.driverOverview]);

  const onShift = overview.data?.assignment?.shiftStatus === "ON_SHIFT";

  async function submitShift(action: "start" | "end") {
    setPendingAction(action);
    try {
      await shift.mutateAsync({ action, note: note || undefined });
      toast.success(action === "start" ? "Shift dimulai." : "Shift diakhiri.");
      setNote("");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPendingAction(null);
    }
  }

  async function sendPosition() {
    setPendingAction("location");
    try {
      const position = await geolocation.request();
      if (!position) return;
      await location.mutateAsync({ latitude: position.lat, longitude: position.lng });
      toast.success("Posisi bus tersimpan sebagai lokasi terakhir.");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPendingAction(null);
    }
  }

  if (overview.isLoading) return <InlineLoader label="Memuat data penugasan..." />;

  if (overview.isError) {
    return (
      <ErrorState message={errorMessage(overview.error)} onRetry={() => void overview.refetch()} />
    );
  }

  const data = overview.data!;
  const bus = data.bus;

  return (
    <div className="space-y-4">
      {data.notices.length > 0 ? (
        <ul className="space-y-2">
          {data.notices.map((notice) => (
            <li
              key={notice}
              className="flex items-start gap-2 rounded-xl border border-amber-300/50 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
            >
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              {notice}
            </li>
          ))}
        </ul>
      ) : null}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between gap-2 text-base">
            <span>Bus yang ditugaskan</span>
            {bus ? <BusStatusBadge status={bus.status} /> : null}
          </CardTitle>
          <CardDescription>
            Data penugasan diambil langsung dari basis data operasional.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {bus ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{bus.fleetNumber}</Badge>
                <span className="font-mono text-xs text-muted-foreground">{bus.plateNumber}</span>
                <Badge variant="outline">{BUS_TYPE_LABELS[bus.busType]}</Badge>
              </div>

              <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Status terakhir</dt>
                  <dd>{formatDateTime(bus.statusUpdatedAt)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Catatan status</dt>
                  <dd>{bus.statusNote ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Rute / trip</dt>
                  <dd>
                    {data.assignment?.route
                      ? `${data.assignment.route.shortName} · ${data.assignment.route.longName}`
                      : "Belum ada rute"}
                    {data.assignment?.trip ? ` · Trip ${data.assignment.trip.tripId}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Lokasi GPS terakhir</dt>
                  <dd>
                    {bus.lastLatitude !== null && bus.lastLongitude !== null
                      ? `${bus.lastLatitude.toFixed(5)}, ${bus.lastLongitude.toFixed(5)} · ${formatIsoRelative(bus.lastLocationAt)}`
                      : "Belum pernah dilaporkan"}
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <p className="text-muted-foreground">
              Belum ada bus yang ditugaskan. Hubungi administrator operasional.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="size-4" /> Shift
          </CardTitle>
          <CardDescription>
            {onShift
              ? `Shift berjalan sejak ${formatDateTime(data.assignment?.startedAt)}.`
              : data.lastShiftMinutes
                ? `Shift terakhir ${formatMinutes(data.lastShiftMinutes)}.`
                : "Belum ada riwayat shift."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              className="flex-1"
              onClick={() => void submitShift("start")}
              disabled={pendingAction !== null || onShift}
            >
              {pendingAction === "start" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <PlayCircle className="size-4" />
              )}
              Mulai shift
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => void submitShift("end")}
              disabled={pendingAction !== null || !onShift}
            >
              {pendingAction === "end" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Square className="size-4" />
              )}
              Akhiri shift
            </Button>
          </div>

          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Catatan shift (opsional)"
            className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />

          <Button
            variant="secondary"
            className="w-full"
            onClick={() => void sendPosition()}
            disabled={pendingAction !== null || !bus}
          >
            {pendingAction === "location" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <MapPin className="size-4" />
            )}
            Kirim posisi GPS bus
          </Button>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Posisi hanya dikirim saat Anda menekan tombol ini dan disimpan sebagai lokasi
            terakhir yang dilaporkan, bukan pelacakan berkelanjutan.
          </p>
        </CardContent>
      </Card>
      <div className="grid gap-3 sm:grid-cols-3">
        <QuickAction
          href="/driver/status"
          icon={<Gauge className="size-4" />}
          label="Ubah status bus"
        />
        <QuickAction
          href="/driver/incident"
          icon={<TriangleAlert className="size-4" />}
          label="Lapor insiden"
        />
        <QuickAction
          href="/driver/history"
          icon={<History className="size-4" />}
          label="Riwayat aktivitas"
        />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Wrench className="size-4" /> Laporan insiden saya
          </CardTitle>
          <CardDescription>
            {data.openIncidentCount} laporan masih diproses dari total{" "}
            {incidents.data?.length ?? 0} laporan Anda.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {incidents.isLoading ? <InlineLoader label="Memuat laporan..." /> : null}

          {(incidents.data ?? []).slice(0, 4).map((incident) => (
            <div key={incident.id} className="rounded-xl border border-border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs">{incident.code}</span>
                <IncidentStatusBadge status={incident.status} />
                <IncidentSeverityBadge severity={incident.verifiedSeverity ?? incident.severity} />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {INCIDENT_CATEGORY_LABELS[incident.category]} ·{" "}
                {formatDateTime(incident.occurredAt)}
              </p>
              <p className="mt-1 text-sm">{incident.description}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Status: {INCIDENT_STATUS_LABELS[incident.status]}
              </p>
            </div>
          ))}

          {(incidents.data ?? []).length === 0 && !incidents.isLoading ? (
            <p className="text-sm text-muted-foreground">Belum ada laporan insiden.</p>
          ) : null}

          <Separator />
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/driver/incident">
                Buat laporan baru <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}