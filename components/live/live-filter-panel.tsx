"use client";

import * as React from "react";
import {
  ArrowUpDown,
  CheckCircle2,
  Filter,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  Route,
  Search,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RouteBadge } from "@/components/common/route-badge";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils/cn";
import { formatNumber } from "@/lib/utils/format";
import { OCCUPANCY_LEVELS, directionLabel, occupancyTone } from "@/lib/utils/live-filter";
import type { LiveFilters } from "@/lib/utils/live-filter";
import { routeColor } from "@/lib/utils/route-color";
import type { LiveDirection, LiveRoute } from "@/types/transjakarta";

/** Corridor row shown when a search misses the simulated payload. */
export interface LiveRouteHint {
  id: string;
  shortName: string;
  longName: string;
  service: string;
  /** Hex colour without leading "#". */
  color: string;
  /** Hex colour without leading "#". */
  textColor: string;
}

export interface LiveFilterPanelProps {
  filters: LiveFilters;
  onChange: (next: LiveFilters) => void;
  /** Corridors allowed by the search box, richest visible fleet first. */
  routes: LiveRoute[];
  /** Visible fleet size per corridor id. */
  countByRoute: Map<string, number>;
  /** Load levels present in the payload. */
  levelsInUse: string[];
  /** Directions present in the payload. */
  directions: LiveDirection[];
  /** Corridors hidden by the corridor filter. */
  excludedRoutes: number;
  /** Corridors skipped because they run no visible vehicle. */
  emptyRoutes: number;
  /** Note describing how much of the feed the current payload covers. */
  scopeNote?: string;
  /** Corridors found in the GTFS index when the search missed the payload. */
  routeHints?: LiveRouteHint[];
  /** True while the GTFS index lookup for `routeHints` is in flight. */
  hintsLoading?: boolean;
  /** Switches the service filter so the hinted corridor can be loaded. */
  onUseService?: (service: string) => void;
  /** Corridor row under the pointer; the map draws it as the emphasised line. */
  onHoverRoute?: (routeId: string | null) => void;
  paused: boolean;
  onPausedChange: (paused: boolean) => void;
  rushHour: boolean;
  onRushHourChange: (enabled: boolean) => void;
  onFitAll: () => void;
  onReset: () => void;
  className?: string;
}

/** Corridor rows rendered before the list is collapsed behind "tampilkan semua". */
const COLLAPSED_ROUTES = 6;

function Toggle({
  active,
  onClick,
  children,
  style,
  className,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      style={style}
      className={cn(
        "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
        active
          ? "border-primary bg-primary/10 text-primary"
          : "border-border text-muted-foreground hover:bg-muted",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Section heading shared by the panel blocks. */
function Block({
  icon,
  title,
  hint,
  action,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  hint?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div className="flex items-center gap-1.5">
        <span className="text-muted-foreground">{icon}</span>
        <h3 className="text-label-sm font-semibold uppercase tracking-wide">{title}</h3>
        {hint ? <span className="text-[11px] text-muted-foreground">{hint}</span> : null}
        <span className="ml-auto">{action}</span>
      </div>
      {children}
    </section>
  );
}


/** Corridor, load and direction filters plus the simulation pause switch. */
export function LiveFilterPanel({
  filters,
  onChange,
  routes,
  countByRoute,
  levelsInUse,
  directions,
  excludedRoutes,
  emptyRoutes,
  scopeNote,
  routeHints,
  hintsLoading = false,
  onUseService,
  onHoverRoute,
  paused,
  onPausedChange,
  rushHour,
  onRushHourChange,
  onFitAll,
  onReset,
  className,
}: LiveFilterPanelProps) {
  const [showAllRoutes, setShowAllRoutes] = React.useState(false);

  const visibleRoutes = React.useMemo(
    () => (showAllRoutes ? routes : routes.slice(0, COLLAPSED_ROUTES)),
    [routes, showAllRoutes],
  );

  const visibleFleet = React.useMemo(
    () => Array.from(countByRoute.values()).reduce((total, count) => total + count, 0),
    [countByRoute],
  );

  const toggleRoute = React.useCallback(
    (routeId: string) => {
      const next = new Set(filters.routeIds);
      if (next.has(routeId)) next.delete(routeId);
      else next.add(routeId);
      onChange({ ...filters, routeIds: next });
    },
    [filters, onChange],
  );

  const toggleLevel = React.useCallback(
    (level: string) => {
      const next = new Set(filters.occupancy);
      if (next.has(level)) next.delete(level);
      else next.add(level);
      onChange({ ...filters, occupancy: next });
    },
    [filters, onChange],
  );

  const toggleDirection = React.useCallback(
    (direction: LiveDirection) => {
      const next = new Set(filters.directions);
      if (next.has(direction)) next.delete(direction);
      else next.add(direction);
      onChange({ ...filters, directions: next });
    },
    [filters, onChange],
  );

  const activeCount =
    filters.routeIds.size +
    filters.occupancy.size +
    filters.directions.size +
    (filters.query.trim() ? 1 : 0);

  return (
    <div className={cn("flex min-h-0 flex-col gap-4 p-4", className)}>
      <header className="flex items-center gap-2">
        <Filter className="size-4 text-muted-foreground" />
        <h2 className="font-display text-title-md">Filter armada</h2>
        {activeCount > 0 ? <Badge variant="accent">{activeCount} aktif</Badge> : null}
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto"
          onClick={onReset}
          disabled={activeCount === 0}
        >
          <RotateCcw />
          Reset
        </Button>
      </header>

      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={filters.query}
          onChange={(event) => onChange({ ...filters, query: event.target.value })}
          placeholder="Cari koridor, layanan, atau nomor lambung"
          aria-label="Cari koridor atau armada"
          className="h-9 w-full rounded-lg border border-input bg-background pl-8 pr-8 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/40"
        />
        {filters.query ? (
          <button
            type="button"
            aria-label="Bersihkan pencarian"
            onClick={() => onChange({ ...filters, query: "" })}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>

      <Block
        icon={<Route className="size-3.5" />}
        title="Koridor"
        hint={filters.routeIds.size > 0 ? `${filters.routeIds.size} dipilih` : "semua"}
        action={
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={() =>
                onChange({
                  ...filters,
                  routeIds:
                    filters.routeIds.size === routes.length
                      ? new Set()
                      : new Set(routes.map((route) => route.id)),
                })
              }
              disabled={routes.length === 0}
            >
              {filters.routeIds.size === routes.length && routes.length > 0 ? "Kosongkan" : "Pilih semua"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={onFitAll}
            >
              Sesuaikan peta
            </Button>
          </div>
        }
      >
        {routes.length === 0 ? (
          <div className="space-y-2">
            <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-[11px] text-muted-foreground">
              {filters.query.trim()
                ? `Tidak ada koridor cocok dengan "${filters.query.trim()}".`
                : "Tidak ada koridor pada filter ini."}
              {scopeNote ? ` ${scopeNote}` : null}
            </p>

            {hintsLoading || (routeHints && routeHints.length > 0) ? (
              <div className="space-y-1 rounded-md border border-border bg-muted/40 p-2">
                <p className="text-[11px] text-muted-foreground">
                  Ada di indeks GTFS - pilih layanannya untuk memuat armadanya:
                </p>
                {hintsLoading && (!routeHints || routeHints.length === 0) ? (
                  <p className="text-[11px] text-muted-foreground">Mencari di indeks GTFS...</p>
                ) : null}
                {(routeHints ?? []).map((hint) => (
                  <div key={hint.id} className="flex items-center gap-2">
                    <RouteBadge
                      shortName={hint.shortName}
                      color={hint.color}
                      textColor={hint.textColor}
                      size="sm"
                    />
                    <span className="min-w-0 flex-1 truncate text-[11px]">{hint.longName}</span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-6 shrink-0 px-2 text-[11px]"
                      onClick={() => onUseService?.(hint.service)}
                    >
                      {hint.service}
                    </Button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <>
            <ul className="max-h-72 space-y-0.5 overflow-y-auto pr-1">
              {visibleRoutes.map((route) => {
                const active = filters.routeIds.has(route.id);
                return (
                  <li key={route.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleRoute(route.id)}
                      onMouseEnter={() => onHoverRoute?.(route.id)}
                      onMouseLeave={() => onHoverRoute?.(null)}
                      onFocus={() => onHoverRoute?.(route.id)}
                      onBlur={() => onHoverRoute?.(null)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-xs transition-colors",
                        active ? "bg-primary/10 text-primary" : "hover:bg-muted",
                      )}
                    >
                      <RouteBadge
                        shortName={route.shortName}
                        color={route.color}
                        textColor={route.textColor}
                        size="sm"
                      />
                      <span className="min-w-0 flex-1 truncate">{route.longName}</span>
                      <span className="shrink-0 tabular-nums text-[11px] text-muted-foreground">
                        {formatNumber(countByRoute.get(route.id) ?? 0)}
                      </span>
                      {active ? (
                        <CheckCircle2 className="size-3.5 shrink-0" />
                      ) : (
                        <span
                          className="size-2.5 shrink-0 rounded-full opacity-70"
                          style={{ backgroundColor: routeColor(route.color) }}
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            {routes.length > COLLAPSED_ROUTES ? (
              <Button
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={() => setShowAllRoutes((value) => !value)}
              >
                {showAllRoutes
                  ? "Ringkas daftar koridor"
                  : `Tampilkan ${routes.length - COLLAPSED_ROUTES} koridor lain`}
              </Button>
            ) : null}
          </>
        )}
      </Block>

      <Block icon={<Gauge className="size-3.5" />} title="Muatan" hint="kapasitas terpakai">
        {levelsInUse.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">Belum ada data muatan.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {OCCUPANCY_LEVELS.filter((level) => levelsInUse.includes(level)).map((level) => (
              <Toggle
                key={level}
                active={filters.occupancy.has(level)}
                onClick={() => toggleLevel(level)}
              >
                {level}
              </Toggle>
            ))}
          </div>
        )}
        {filters.occupancy.size > 0 ? (
          <p className="flex flex-wrap gap-1 text-[11px] text-muted-foreground">
            {Array.from(filters.occupancy).map((level) => (
              <Badge key={level} variant={occupancyTone(level)}>
                {level}
              </Badge>
            ))}
          </p>
        ) : null}
      </Block>

      <Block icon={<ArrowUpDown className="size-3.5" />} title="Arah jalan" hint="sesuai GTFS">
        <div className="flex flex-wrap gap-1.5">
          {directions.map((direction) => (
            <Toggle
              key={direction}
              active={filters.directions.has(direction)}
              onClick={() => toggleDirection(direction)}
            >
              {directionLabel(direction)}
            </Toggle>
          ))}
        </div>
      </Block>

      <Block icon={paused ? <Pause className="size-3.5" /> : <Play className="size-3.5" />} title="Simulasi">
        <label className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-2">
          <span className="min-w-0 flex-1 text-[11px] leading-snug text-muted-foreground">
            {paused
              ? "Jeda: bus berhenti bergerak, umpan tetap diperbarui."
              : "Bus bergerak mengikuti kecepatan rencana simulasi."}
          </span>
          <Switch
            checked={!paused}
            onCheckedChange={(checked) => onPausedChange(!checked)}
            aria-label={paused ? "Lanjutkan simulasi" : "Jeda simulasi"}
          />
        </label>
        <label className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-2">
          <span className="min-w-0 flex-1 text-[11px] leading-snug text-muted-foreground">
            {rushHour
              ? "Rush hour aktif: bus lebih lambat dan halte lebih ramai."
              : "Rush hour: perlambat bus dan tambah penumpang di halte."}
          </span>
          <Switch
            checked={rushHour}
            onCheckedChange={onRushHourChange}
            aria-label={rushHour ? "Matikan simulasi rush hour" : "Aktifkan simulasi rush hour"}
          />
        </label>
      </Block>

      <footer className="mt-auto space-y-1 border-t border-border pt-2 text-[11px] text-muted-foreground">
        <p className="tabular-nums">
          {formatNumber(visibleFleet)} bus · {formatNumber(routes.length)} koridor tampil.
        </p>
        {scopeNote ? <p className="tabular-nums">{scopeNote}</p> : null}
        {excludedRoutes > 0 ? (
          <p className="tabular-nums">{formatNumber(excludedRoutes)} koridor disembunyikan filter.</p>
        ) : null}
        {emptyRoutes > 0 ? (
          <p className="tabular-nums">
            {formatNumber(emptyRoutes)} koridor tanpa armada cocok.
          </p>
        ) : null}
      </footer>
    </div>
  );
}

export default LiveFilterPanel;
