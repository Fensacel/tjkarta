"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  ListFilter,
  Maximize2,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Rows3,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ErrorState, InlineLoader } from "@/components/common/states";
import { LiveFilterPanel } from "@/components/live/live-filter-panel";
import type { LiveRouteHint } from "@/components/live/live-filter-panel";
import { LiveLegend } from "@/components/live/live-legend";
import { LiveStatsCard } from "@/components/live/live-stats-card";
import { LiveVehicleDetails } from "@/components/live/live-vehicle-details";
import { LiveVehicleList } from "@/components/live/live-vehicle-list";
import type { MapBounds } from "@/components/live/live-map";
import { DEFAULT_MAP_LAYERS, type MapIncidentMarker, type MapLayers } from "@/lib/utils/map-layers";
import { MapToolbar } from "@/components/command/map-toolbar";
import { LIVE_REFETCH_MS, useLiveFleetQuery, useRoutesQuery } from "@/hooks/use-api";
import { usePublicIncidentsQuery } from "@/hooks/use-ops-api";
import { INCIDENT_CATEGORY_LABELS } from "@/lib/utils/ops-labels";
import { useDebounce, useMediaQuery } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils/cn";
import { formatClock, formatNumber } from "@/lib/utils/format";
import { routeColor } from "@/lib/utils/route-color";
import {
  applyLiveFilters,
  createLiveFilters,
  directionsInUse,
  occupancyLevelsInUse,
  summariseFleet,
  type LiveFilters,
} from "@/lib/utils/live-filter";
import type { VehicleProjection } from "@/lib/utils/live-sim";
import type { LiveRoute, LiveSnapshot } from "@/types/transjakarta";

/** Leaflet needs `window`, so the map is loaded on the client only. */
const LiveMap = dynamic(() => import("@/components/live/live-map"), {
  ssr: false,
  loading: () => <InlineLoader label="Menyiapkan peta..." />,
});

const ALL_SERVICES = "Semua";

/** Shared empty values so the panel props stay referentially stable. */
const EMPTY_ROUTES: LiveRoute[] = [];
const EMPTY_COUNTS = new Map<string, number>();
const EMPTY_HINTS: LiveRouteHint[] = [];

/** Bounding box of every halte on the given corridors, or null when empty. */
export function boundsForRoutes(
  snapshot: LiveSnapshot,
  routeIds: string[] | null,
): MapBounds {
  const wanted = routeIds && routeIds.length > 0 ? new Set(routeIds) : null;
  let south = Infinity;
  let west = Infinity;
  let north = -Infinity;
  let east = -Infinity;
  let found = false;

  for (const route of snapshot.routes) {
    if (wanted && !wanted.has(route.id)) continue;
    for (const corridor of route.corridors) {
      for (const stop of corridor.stops) {
        found = true;
        if (stop.lat < south) south = stop.lat;
        if (stop.lat > north) north = stop.lat;
        if (stop.lng < west) west = stop.lng;
        if (stop.lng > east) east = stop.lng;
      }
    }
  }

  return found ? [[south, west], [north, east]] : null;
}

type MobileSheet = "filters" | "list" | null;

/** Dashboard shell: filter rail, map canvas, floating telemetry and sheets. */
export function LiveMapScreen() {
  const router = useRouter();
  const [service, setService] = React.useState(ALL_SERVICES);
  const [filters, setFilters] = React.useState<LiveFilters>(() => createLiveFilters());
  const [paused, setPaused] = React.useState(false);
  const [rushHour, setRushHour] = React.useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = React.useState<string | null>(null);
  const [hoveredRouteId, setHoveredRouteId] = React.useState<string | null>(null);
  const [fitToken, setFitToken] = React.useState(0);
  const [focusToken, setFocusToken] = React.useState(0);
  const [railOpen, setRailOpen] = React.useState(true);
  const [statsCollapsedOverride, setStatsCollapsedOverride] = React.useState<boolean | null>(null);
  const [legendCollapsed, setLegendCollapsed] = React.useState(true);
  const [mobileSheet, setMobileSheet] = React.useState<MobileSheet>(null);
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [layers, setLayers] = React.useState<MapLayers>(DEFAULT_MAP_LAYERS);
  const [recenterToken, setRecenterToken] = React.useState(0);
  const [now, setNow] = React.useState(() => Date.now());

  const projectionsRef = React.useRef<Map<string, VehicleProjection>>(new Map());
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const debouncedQuery = useDebounce(filters.query, 250);

  /** Phones start with the telemetry card collapsed; the user can override it. */
  const statsCollapsed = statsCollapsedOverride ?? !isDesktop;
  const toggleStatsCollapsed = React.useCallback(() => {
    setStatsCollapsedOverride((previous) => !(previous ?? !isDesktop));
  }, [isDesktop]);

  const query = useLiveFleetQuery(service);
  const snapshot = query.data?.snapshot ?? null;
  const incidentsQuery = usePublicIncidentsQuery();
  const incidentMarkers = React.useMemo<MapIncidentMarker[]>(
    () =>
      (incidentsQuery.data ?? [])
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
    [incidentsQuery.data],
  );

  /**
   * Service families are read from the payload itself: the default snapshot
   * covers every family, so the union stays complete after narrowing.
   */
  const [serviceOptions, setServiceOptions] = React.useState<string[]>([ALL_SERVICES]);
  React.useEffect(() => {
    if (!snapshot) return;
    setServiceOptions((previous) => {
      const seen = new Set(previous);
      for (const route of snapshot.routes) seen.add(route.service);
      const next = [ALL_SERVICES, ...Array.from(seen).filter((item) => item !== ALL_SERVICES)];
      return next.join("|") === previous.join("|") ? previous : next;
    });
  }, [snapshot]);

  React.useEffect(() => {
    const period = selectedVehicleId ? 1000 : 15000;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), period);
    return () => window.clearInterval(id);
  }, [selectedVehicleId]);

  /** Search is debounced before it reaches the filter pass. */
  const effectiveFilters = React.useMemo<LiveFilters>(
    () => ({ ...filters, query: debouncedQuery }),
    [filters, debouncedQuery],
  );

  const result = React.useMemo(
    () => (snapshot ? applyLiveFilters(snapshot, effectiveFilters) : null),
    [snapshot, effectiveFilters],
  );

  const vehicles = result?.vehicles ?? [];
  const summary = React.useMemo(() => summariseFleet(vehicles), [vehicles]);
  const displaySummary = React.useMemo(
    () =>
      rushHour && summary.avgSpeedKph !== null
        ? { ...summary, avgSpeedKph: summary.avgSpeedKph * 0.72 }
        : summary,
    [rushHour, summary],
  );
  const levelsInUse = React.useMemo(() => occupancyLevelsInUse(vehicles), [vehicles]);
  const directions = React.useMemo(() => directionsInUse(vehicles), [vehicles]);

  const routesById = React.useMemo(
    () => new Map((snapshot?.routes ?? []).map((route) => [route.id, route])),
    [snapshot],
  );

  const selectedVehicle = React.useMemo(
    () => vehicles.find((vehicle) => vehicle.id === selectedVehicleId) ?? null,
    [vehicles, selectedVehicleId],
  );

  const selectedStops = React.useMemo(() => {
    if (!selectedVehicle) return undefined;
    const corridor = routesById
      .get(selectedVehicle.routeId)
      ?.corridors.find((entry) => entry.direction === selectedVehicle.direction);
    if (!corridor) return undefined;
    return { stopNames: corridor.stops.map((stop) => stop.name) };
  }, [selectedVehicle, routesById]);

  /**
   * Viewport follows the filtered corridors. `FitBounds` compares the serialised
   * bounds, so cosmetic filter changes never move the camera.
   */
  const bounds = React.useMemo<MapBounds>(() => {
    if (!snapshot || !result) return null;
    return boundsForRoutes(
      snapshot,
      result.routes.map((route) => route.id),
    );
  }, [snapshot, result]);

  const handleVehicleSelect = React.useCallback((vehicleId: string) => {
    setSelectedVehicleId(vehicleId);
    setDetailsOpen(true);
    setMobileSheet(null);
  }, []);

  const handleMapClick = React.useCallback(() => {
    setSelectedVehicleId(null);
    setDetailsOpen(false);
  }, []);

  const handleReset = React.useCallback(() => setFilters(createLiveFilters()), []);
  const handleFitAll = React.useCallback(() => setFitToken((token) => token + 1), []);
  /** Switch the service filter, keeping the option available in the select. */
  const handleUseService = React.useCallback((next: string) => {
    setServiceOptions((previous) => (previous.includes(next) ? previous : [...previous, next]));
    setService(next);
    setMobileSheet(null);
  }, []);
  const handleFocusSelected = React.useCallback(() => {
    setFocusToken((token) => token + 1);
    setMobileSheet(null);
  }, []);

  const generatedAt = snapshot?.generatedAt ?? now;
  const ageSeconds = Math.max(0, Math.round((now - generatedAt) / 1000));
  const nextRefreshIn = Math.max(0, Math.round(LIVE_REFETCH_MS / 1000) - (ageSeconds % Math.round(LIVE_REFETCH_MS / 1000)));
  const clock = formatClock(new Date(now));

  /** Payload slice notice: the feed returns its widest corridors first. */
  const scopeNote = snapshot
    ? snapshot.scope.routes < snapshot.scope.matchedRoutes
      ? `Pencarian hanya menjangkau ${formatNumber(snapshot.scope.routes)} koridor berdata dari ${formatNumber(snapshot.scope.matchedRoutes)} koridor cocok.`
      : ""
    : "";

  const selectedRouteIds = React.useMemo(() => Array.from(filters.routeIds), [filters.routeIds]);
  const visibleRoutes = result ? result.routes : EMPTY_ROUTES;
  const countByRoute = result ? result.countByRoute : EMPTY_COUNTS;

  /**
   * The simulated feed carries only its widest corridors, so a search can miss a
   * corridor that exists in the GTFS index. Look the text up there instead of
   * leaving the user with an empty list.
   */
  const searchText = effectiveFilters.query.trim();
  const showGtfsHint = searchText.length >= 2 && visibleRoutes.length === 0;
  const gtfsHintQuery = useRoutesQuery({ q: searchText, perPage: 5, enabled: showGtfsHint });

  const routeHints = React.useMemo(() => {
    if (!showGtfsHint) return EMPTY_HINTS;
    return (gtfsHintQuery.data?.items ?? []).map((route) => ({
      id: route.id,
      shortName: route.short_name,
      longName: route.long_name,
      service: route.description,
      color: route.color,
      textColor: route.text_color,
    }));
  }, [showGtfsHint, gtfsHintQuery.data]);

  /** Chips under the mobile map: the corridors carrying the most buses. */
  const topRoutes = React.useMemo(() => visibleRoutes.slice(0, 6), [visibleRoutes]);

  const handleRouteChipToggle = React.useCallback((routeId: string) => {
    setFilters((previous) => {
      const next = new Set(previous.routeIds);
      if (next.has(routeId)) next.delete(routeId);
      else next.add(routeId);
      return { ...previous, routeIds: next };
    });
  }, []);

  const detailsSide: "right" | "bottom" = isDesktop ? "right" : "bottom";

  /** Groups active in the filter, shown as a badge on the mobile trigger. */
  const activeFilterCount =
    filters.routeIds.size +
    filters.occupancy.size +
    filters.directions.size +
    (filters.query.trim() ? 1 : 0);

  if (!snapshot) {
    return (
      <div className="space-y-4">
        <header className="space-y-1">
          <h1 className="font-display text-headline-lg-mobile sm:text-headline-lg">Peta Langsung</h1>
          <p className="text-sm text-muted-foreground">
            Simulasi pergerakan armada di atas koridor GTFS.
          </p>
        </header>
        {query.isError ? (
          <ErrorState
            title="Gagal memuat simulasi armada"
            message={query.error instanceof Error ? query.error.message : undefined}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <div className="rounded-2xl border border-border bg-card">
            <InlineLoader label="Memuat simulasi armada..." />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 lg:space-y-4">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-headline-lg-mobile sm:text-headline-lg">
              Peta Langsung
            </h1>
            <Badge variant="warning" className="hidden sm:inline-flex">
              Simulasi
            </Badge>
          </div>
          <p className="hidden text-sm text-muted-foreground sm:block">
            Pergerakan armada dihitung dari koridor GTFS - bukan pelacakan GPS resmi.
          </p>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Select value={service} onValueChange={setService}>
            <SelectTrigger className="h-9 w-[8.5rem] sm:w-[10.5rem]" aria-label="Jenis layanan">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {serviceOptions.map((option) => (
                <SelectItem key={option} value={option}>
                  {option === ALL_SERVICES ? "Semua layanan" : option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            <RefreshCw className={cn(query.isFetching && "animate-spin")} />
            <span className="hidden sm:inline">Muat ulang</span>
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 gap-3 lg:gap-4">
        <aside
          className={cn(
            "tj-card hidden shrink-0 flex-col overflow-hidden lg:flex",
            railOpen ? "w-80" : "w-11",
          )}
        >
          <div className="flex items-center gap-1 border-b border-border px-2 py-1.5">
            {railOpen ? (
              <>
                <span className="tj-label">Filter</span>
                <Badge variant="muted" className="ml-0.5 tabular-nums">
                  {formatNumber(summary.total)}
                </Badge>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="ml-auto"
                  aria-label="Sembunyikan panel armada"
                  onClick={() => setRailOpen(false)}
                >
                  <PanelLeftClose />
                </Button>
              </>
            ) : (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Tampilkan panel armada"
                onClick={() => setRailOpen(true)}
              >
                <PanelLeftOpen />
              </Button>
            )}
          </div>

          {railOpen ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="tj-scroll max-h-[48%] overflow-y-auto border-b border-border">
                <LiveFilterPanel
                  filters={filters}
                  onChange={setFilters}
                  routes={result?.routes ?? []}
                  countByRoute={result?.countByRoute ?? new Map<string, number>()}
                  levelsInUse={levelsInUse}
                  directions={directions}
                  excludedRoutes={result?.excludedRoutes ?? 0}
                  emptyRoutes={result?.emptyRoutes ?? 0}
                  scopeNote={scopeNote}
                  routeHints={routeHints}
                  hintsLoading={gtfsHintQuery.isFetching}
                  onUseService={handleUseService}
                  onHoverRoute={setHoveredRouteId}
                  paused={paused}
                  onPausedChange={setPaused}
                  rushHour={rushHour}
                  onRushHourChange={setRushHour}
                  onFitAll={handleFitAll}
                  onReset={handleReset}
                />
              </div>

              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex items-center gap-2 px-3 pb-1 pt-3">
                  <span className="tj-label">Armada</span>
                  <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                    {formatNumber(vehicles.length)} bus
                  </span>
                </div>
                <div className="tj-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3">
                  <LiveVehicleList
                    vehicles={vehicles}
                    routesById={routesById}
                    selectedVehicleId={selectedVehicleId}
                    onSelect={handleVehicleSelect}
                    onHoverRoute={setHoveredRouteId}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center gap-3 py-3">
              <ChevronRight className="size-4 text-muted-foreground" />
              <span className="tj-label [writing-mode:vertical-rl]">Panel armada</span>
            </div>
          )}
        </aside>

        <div className="relative min-w-0 flex-1">
          <div className="relative h-[52dvh] min-h-[320px] overflow-hidden rounded-2xl border border-border bg-muted lg:h-[calc(100dvh-13rem)] lg:min-h-[520px]">
            <LiveMap
              snapshot={snapshot}
              vehicles={vehicles}
              bounds={bounds}
              selectedRouteIds={selectedRouteIds}
              hoveredRouteId={hoveredRouteId}
              selectedVehicleId={selectedVehicleId}
              paused={paused}
              rushHour={rushHour}
              fitToken={fitToken}
              focusToken={focusToken}
              recenterToken={recenterToken}
              layers={layers}
              incidents={incidentMarkers}
              className="size-full"
              onVehicleSelect={handleVehicleSelect}
              onMapClick={handleMapClick}
              onIncidentSelect={() => router.push("/incidents")}
              projectionsRef={projectionsRef}
            />

            <div className="absolute left-2 top-2 z-[2] max-w-[calc(100%-4.5rem)] sm:left-3 sm:top-3">
              <LiveStatsCard
                paused={paused}
                rushHour={rushHour}
                clock={clock}
                summary={displaySummary}
                trackedTotal={snapshot.scope.vehicles}
                corridorTotal={snapshot.scope.routes}
                secondsSinceUpdate={ageSeconds}
                nextRefreshIn={nextRefreshIn}
                collapsed={statsCollapsed}
                compact={!isDesktop}
                onToggle={toggleStatsCollapsed}
              />
            </div>

            <div className="absolute bottom-3 left-3 z-[2] hidden md:block">
              <LiveLegend
                corridors={visibleRoutes}
                countByRoute={countByRoute}
                collapsed={legendCollapsed}
                onToggle={() => setLegendCollapsed((value) => !value)}
              />
            </div>

            <div className="absolute bottom-7 right-3 z-[2] max-w-[calc(100%-1.5rem)]">
              <MapToolbar
                layers={layers}
                onLayersChange={setLayers}
                onRecenter={() => setRecenterToken((token) => token + 1)}
                onFitAll={handleFitAll}
                counts={{
                  vehicles: vehicles.length,
                  routes: visibleRoutes.length,
                  incidents: incidentMarkers.length,
                  stops: visibleRoutes.reduce(
                    (total, route) =>
                      total +
                      route.corridors.reduce((count, corridor) => count + corridor.stops.length, 0),
                    0,
                  ),
                }}
              />
            </div>

          </div>
        </div>
      </div>
      {/* Mobile controls sit below the map so the canvas keeps its full height;
          the corridor chips are the quickest way to focus a single line. */}
      <div className="space-y-2 lg:hidden">
        {topRoutes.length > 0 ? (
          <div className="tj-scroll flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {topRoutes.map((route) => {
              const active = filters.routeIds.has(route.id);
              return (
                <button
                  key={route.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleRouteChipToggle(route.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-surface text-muted-foreground",
                  )}
                >
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: routeColor(route.color) }}
                  />
                  {route.shortName}
                  <span className="tabular-nums opacity-70">
                    {countByRoute.get(route.id) ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            aria-label="Cari armada atau koridor"
            onClick={() => setMobileSheet("filters")}
          >
            <Search />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => setMobileSheet("filters")}
          >
            <ListFilter />
            Filter
            {activeFilterCount > 0 ? (
              <Badge variant="muted" className="ml-0.5 tabular-nums">
                {activeFilterCount}
              </Badge>
            ) : null}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => setMobileSheet("list")}
          >
            <Rows3 />
            Daftar ({formatNumber(vehicles.length)})
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            aria-label="Sesuaikan peta ke semua koridor"
            onClick={handleFitAll}
          >
            <Maximize2 />
          </Button>
        </div>
      </div>



      <Sheet
        open={mobileSheet === "filters"}
        onOpenChange={(open) => setMobileSheet(open ? "filters" : null)}
      >
        <SheetContent side="bottom" className="max-h-[85dvh] gap-0 overflow-hidden p-0">
          <SheetHeader className="px-4 pt-4">
            <SheetTitle>Filter armada</SheetTitle>
            <SheetDescription>
              Saring koridor, muatan dan arah pada simulasi armada.
            </SheetDescription>
          </SheetHeader>
          <div className="tj-scroll min-h-0 flex-1 overflow-y-auto pb-4">
            <LiveFilterPanel
              filters={filters}
              onChange={setFilters}
              routes={visibleRoutes}
              countByRoute={countByRoute}
              levelsInUse={levelsInUse}
              directions={directions}
              excludedRoutes={result?.excludedRoutes ?? 0}
              emptyRoutes={result?.emptyRoutes ?? 0}
              scopeNote={scopeNote}
              routeHints={routeHints}
              hintsLoading={gtfsHintQuery.isFetching}
              onUseService={handleUseService}
              onHoverRoute={setHoveredRouteId}
              paused={paused}
              onPausedChange={setPaused}
              rushHour={rushHour}
              onRushHourChange={setRushHour}
              onFitAll={handleFitAll}
              onReset={handleReset}
            />
          </div>
          {/* The legend is a desktop overlay; on phones it lives in this sheet. */}
          <div className="border-t border-border px-3 py-3">
            <LiveLegend
              corridors={visibleRoutes}
              countByRoute={countByRoute}
              collapsed={legendCollapsed}
              onToggle={() => setLegendCollapsed((value) => !value)}
              className="w-full border-0 bg-transparent shadow-none"
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet
        open={mobileSheet === "list"}
        onOpenChange={(open) => setMobileSheet(open ? "list" : null)}
      >
        <SheetContent side="bottom" className="max-h-[85dvh] gap-0 overflow-hidden p-0">
          <SheetHeader className="px-4 pb-2 pt-4">
            <SheetTitle>Armada tampil</SheetTitle>
            <SheetDescription>
              {formatNumber(vehicles.length)} bus dari {formatNumber(visibleRoutes.length)} koridor.
            </SheetDescription>
          </SheetHeader>
          <div className="tj-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-4">
            <LiveVehicleList
              vehicles={vehicles}
              routesById={routesById}
              selectedVehicleId={selectedVehicleId}
              onSelect={handleVehicleSelect}
              onHoverRoute={setHoveredRouteId}
            />
          </div>
        </SheetContent>
      </Sheet>

      <LiveVehicleDetails
        vehicle={selectedVehicle}
        route={selectedVehicle ? routesById.get(selectedVehicle.routeId) : undefined}
        projection={selectedVehicle ? projectionsRef.current.get(selectedVehicle.id) ?? null : null}
        corridor={selectedStops}
        generatedAt={generatedAt}
        now={now}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        onFocusOnMap={handleFocusSelected}
        side={detailsSide}
      />
    </div>
  );
}

export default LiveMapScreen;
