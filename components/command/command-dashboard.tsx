"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  BusFront,
  CheckCircle2,
  Database,
  MousePointerClick,
  RefreshCw,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ErrorState, InlineLoader } from "@/components/common/states";
import { DataProvenanceNote } from "@/components/ops/status-badges";
import { CommandLegend } from "@/components/command/command-legend";
import { FleetActivityTable } from "@/components/command/fleet-activity-table";
import { KpiCard } from "@/components/command/kpi-card";
import { MapToolbar } from "@/components/command/map-toolbar";
import { IncidentsPanel } from "@/components/command/recent-incidents";
import { SelectedVehicleCard } from "@/components/command/selected-vehicle-card";
import { boundsForRoutes } from "@/components/live/live-map-screen";
import { DEFAULT_MAP_LAYERS, type MapIncidentMarker, type MapLayers } from "@/lib/utils/map-layers";
import { useLiveFleetQuery } from "@/hooks/use-api";
import { useMediaQuery } from "@/hooks/use-debounce";
import { useAdminStatsQuery, usePublicIncidentsQuery, useSessionQuery } from "@/hooks/use-ops-api";
import { INCIDENT_CATEGORY_LABELS } from "@/lib/utils/ops-labels";
import { formatClock, formatNumber } from "@/lib/utils/format";
import type { VehicleProjection } from "@/lib/utils/live-sim";

/** Leaflet runs in the browser only. */
const LiveMap = dynamic(() => import("@/components/live/live-map"), {
  ssr: false,
  loading: () => <InlineLoader label="Menyiapkan peta..." />,
});

const LIVE = "Semua";

/** Dashboard: KPIs, the operational map, the selected vehicle, incidents and activity. */
export function CommandDashboard() {
  const router = useRouter();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const session = useSessionQuery();
  const isAdmin = session.data?.role === "ADMIN";

  const [layers, setLayers] = React.useState<MapLayers>(DEFAULT_MAP_LAYERS);
  const [legendCollapsed, setLegendCollapsed] = React.useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = React.useState<string | null>(null);
  const [recenterToken, setRecenterToken] = React.useState(0);
  const [fitToken, setFitToken] = React.useState(0);
  const [focusToken, setFocusToken] = React.useState(0);
  const [now, setNow] = React.useState(() => Date.now());

  const projectionsRef = React.useRef<Map<string, VehicleProjection>>(new Map());

  const fleetQuery = useLiveFleetQuery(LIVE);
  const snapshot = fleetQuery.data?.snapshot ?? null;
  const statsQuery = useAdminStatsQuery(30_000, isAdmin);
  const incidentsQuery = usePublicIncidentsQuery();

  /** The selected vehicle inspector ticks every second; the rest every 15s. */
  React.useEffect(() => {
    const period = selectedVehicleId ? 1000 : 15_000;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), period);
    return () => window.clearInterval(id);
  }, [selectedVehicleId]);

  const vehicles = React.useMemo(() => snapshot?.vehicles ?? [], [snapshot]);
  const routesById = React.useMemo(
    () => new Map((snapshot?.routes ?? []).map((route) => [route.id, route])),
    [snapshot],
  );

  const selectedVehicle = React.useMemo(
    () => vehicles.find((vehicle) => vehicle.id === selectedVehicleId) ?? null,
    [vehicles, selectedVehicleId],
  );

  const selectedRoute = selectedVehicle ? routesById.get(selectedVehicle.routeId) : undefined;
  const selectedCorridor = selectedRoute?.corridors.find(
    (corridor) => corridor.direction === selectedVehicle?.direction,
  );
  const selectedStopNames = selectedCorridor?.stops.map((stop) => stop.name) ?? [];

  const bounds = React.useMemo(
    () => (snapshot ? boundsForRoutes(snapshot, null) : null),
    [snapshot],
  );

  const incidents = incidentsQuery.data ?? [];
  const incidentMarkers = React.useMemo<MapIncidentMarker[]>(
    () =>
      incidents
        .filter(
          (incident): incident is typeof incident & { latitude: number; longitude: number } =>
            typeof incident.latitude === "number" && typeof incident.longitude === "number",
        )
        .map((incident) => ({
          id: incident.id,
          code: incident.code,
          label: `${incident.routeLabel ?? "Seluruh jaringan"} · ${
            INCIDENT_CATEGORY_LABELS[incident.category]
          }`,
          severity: incident.severity,
          lat: incident.latitude,
          lng: incident.longitude,
        })),
    [incidents],
  );

  const stopCount = React.useMemo(
    () =>
      (snapshot?.routes ?? []).reduce(
        (total, route) =>
          total + route.corridors.reduce((count, corridor) => count + corridor.stops.length, 0),
        0,
      ),
    [snapshot],
  );

  const generatedAt = snapshot?.generatedAt ?? now;
  const ageSeconds = Math.max(0, Math.round((now - generatedAt) / 1000));

  const stats = statsQuery.data?.stats;
  const deployment = stats && stats.totalBuses > 0 ? stats.inService / stats.totalBuses : null;

  const refreshAll = React.useCallback(() => {
    void fleetQuery.refetch();
    void incidentsQuery.refetch();
    if (isAdmin) void statsQuery.refetch();
  }, [fleetQuery, incidentsQuery, statsQuery, isAdmin]);

  const refreshing =
    fleetQuery.isFetching || incidentsQuery.isFetching || (isAdmin && statsQuery.isFetching);

  const statsUnavailable = session.isLoading
    ? "Memeriksa sesi..."
    : !isAdmin
      ? "KPI armada dihitung dari basis data operasional dan hanya tersedia untuk akun administrator."
      : statsQuery.isError
        ? "Basis data operasional tidak dapat dihubungi. Jalankan database lalu muat ulang."
        : "Memuat statistik operasional...";

  const vehicleInspector = (
    <SelectedVehicleCard
      vehicle={selectedVehicle}
      route={selectedRoute}
      projection={
        selectedVehicle ? projectionsRef.current.get(selectedVehicle.id) ?? null : null
      }
      corridorStopNames={selectedStopNames}
      generatedAt={generatedAt}
      now={now}
      onFocusOnMap={() => setFocusToken((token) => token + 1)}
    />
  );

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="font-display text-headline-lg-mobile sm:text-headline-lg">
            Ringkasan Operasional
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Pantau aktivitas armada dan kondisi jaringan TransJakarta pada koridor yang tersedia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="gap-1.5">
            <Database className="size-3" />
            GTFS statis + simulasi
          </Badge>
          <Badge variant={snapshot ? "success" : "muted"} className="gap-1.5">
            <CheckCircle2 className="size-3" />
            {snapshot ? "Umpan tersambung" : "Menunggu umpan"}
          </Badge>
          <span className="hidden font-mono text-mono-sm tabular-nums text-muted-foreground sm:inline">
            Sinkron {formatClock(new Date(generatedAt))} WIB
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={refreshAll}
            disabled={refreshing}
            aria-label="Muat ulang data dasbor"
          >
            <RefreshCw className={refreshing ? "animate-spin" : undefined} />
            <span className="hidden sm:inline">Muat ulang</span>
          </Button>
        </div>
      </header>

      <section aria-label="Indikator utama" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard
          label="Total armada"
          value={stats ? formatNumber(stats.totalBuses) : null}
          icon={BusFront}
          hint={stats ? `${formatNumber(stats.inService)} beroperasi` : undefined}
          unavailableHint={statsUnavailable}
        />
        <KpiCard
          label="Armada aktif"
          value={stats ? formatNumber(stats.inService) : null}
          icon={CheckCircle2}
          tone="active"
          progress={deployment}
          hint={
            deployment === null
              ? "Belum ada data deployment"
              : `${Math.round(deployment * 100)}% dari total armada`
          }
          detail={
            stats
              ? `${formatNumber(stats.breakdown)} rusak · ${formatNumber(
                  stats.outOfService,
                )} tidak beroperasi`
              : undefined
          }
          unavailableHint={statsUnavailable}
        />
        <KpiCard
          label="Insiden aktif"
          value={stats ? formatNumber(stats.activeIncidents) : null}
          icon={TriangleAlert}
          tone={stats && stats.criticalIncidents > 0 ? "critical" : "warning"}
          hint={stats ? `${formatNumber(stats.criticalIncidents)} kritis` : undefined}
          detail={
            stats ? `${formatNumber(stats.unverifiedIncidents)} menunggu verifikasi` : undefined
          }
          unavailableHint={statsUnavailable}
        />
        <KpiCard
          label="Dalam perawatan"
          value={stats ? formatNumber(stats.openMaintenance) : null}
          icon={Wrench}
          tone="info"
          hint={stats ? `${formatNumber(stats.maintenance)} bus berstatus perawatan` : undefined}
          detail={stats ? `${formatNumber(stats.onShiftDrivers)} pengemudi bertugas` : undefined}
          unavailableHint={statsUnavailable}
        />
      </section>

      <section className="grid gap-3 lg:grid-cols-3" aria-label="Peta operasional">
        <div className="lg:col-span-2">
          <div className="relative h-[52dvh] min-h-[320px] overflow-hidden rounded-2xl border border-border bg-muted lg:h-[560px]">
            {snapshot ? (
              <LiveMap
                snapshot={snapshot}
                vehicles={vehicles}
                bounds={bounds}
                selectedRouteIds={[]}
                selectedVehicleId={selectedVehicleId}
                layers={layers}
                incidents={incidentMarkers}
                fitToken={fitToken}
                focusToken={focusToken}
                recenterToken={recenterToken}
                className="size-full"
                onVehicleSelect={(vehicleId) => setSelectedVehicleId(vehicleId)}
                onIncidentSelect={() => router.push("/incidents")}
                onMapClick={() => setSelectedVehicleId(null)}
                projectionsRef={projectionsRef}
              />
            ) : fleetQuery.isError ? (
              <ErrorState
                title="Simulasi armada tidak dapat dimuat"
                message={fleetQuery.error instanceof Error ? fleetQuery.error.message : undefined}
                onRetry={() => void fleetQuery.refetch()}
                className="h-full justify-center border-0 bg-transparent"
              />
            ) : (
              <InlineLoader label="Memuat simulasi armada..." />
            )}

            <div className="absolute left-2 top-2 z-[2] max-w-[calc(100%-4.5rem)] sm:left-3 sm:top-3">
              <MapToolbar
                layers={layers}
                onLayersChange={setLayers}
                onRecenter={() => setRecenterToken((token) => token + 1)}
                onFitAll={() => setFitToken((token) => token + 1)}
                counts={{
                  vehicles: vehicles.length,
                  routes: snapshot?.routes.length ?? 0,
                  incidents: incidentMarkers.length,
                  stops: stopCount,
                }}
              />
            </div>

            <div className="absolute bottom-2 left-2 z-[2] hidden md:block">
              <CommandLegend
                ageSeconds={ageSeconds}
                vehicles={vehicles.length}
                corridors={snapshot?.routes.length ?? 0}
                incidents={incidentMarkers.length}
                collapsed={legendCollapsed}
                onToggle={() => setLegendCollapsed((value) => !value)}
              />
            </div>
          </div>

          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground lg:hidden">
            <MousePointerClick className="size-3.5" />
            Ketuk salah satu bus pada peta untuk membuka detail armada.
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-3 lg:max-h-[560px]">
          <div className="hidden lg:block">{vehicleInspector}</div>

          <div className="tj-card min-h-0 flex-1 overflow-hidden p-3">
            <IncidentsPanel
              incidents={incidents}
              isLoading={incidentsQuery.isLoading}
              isError={incidentsQuery.isError}
              errorMessage={
                incidentsQuery.error instanceof Error ? incidentsQuery.error.message : undefined
              }
              onRetry={() => void incidentsQuery.refetch()}
            />
          </div>
        </div>
      </section>

      <FleetActivityTable enabled={isAdmin} compact />

      <DataProvenanceNote className="rounded-2xl border border-border bg-muted/40 px-4 py-3 text-[11px] leading-relaxed text-muted-foreground" />

      {/* Phones open the vehicle inspector as a bottom sheet, not a new page. */}
      <Sheet
        open={!isDesktop && Boolean(selectedVehicle)}
        onOpenChange={(open) => {
          if (!open) setSelectedVehicleId(null);
        }}
      >
        <SheetContent side="bottom" className="max-h-[88dvh] gap-2 overflow-y-auto p-4">
          <SheetHeader>
            <SheetTitle>Detail armada</SheetTitle>
          </SheetHeader>
          {vehicleInspector}
        </SheetContent>
      </Sheet>
    </div>
  );
}

export default CommandDashboard;