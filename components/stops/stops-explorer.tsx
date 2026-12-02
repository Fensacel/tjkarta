"use client";

import * as React from "react";
import { LocateFixed, Search, X } from "lucide-react";
import { AttributionNote, StaticDataDisclaimer } from "@/components/common/attribution-note";
import { PageHeader } from "@/components/common/page-header";
import { PaginationBar } from "@/components/common/pagination-bar";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import { StopsMap } from "@/components/map/stops-map";
import { StopRow, type StopListItem } from "@/components/stops/stop-row";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useNearbyStopsQuery, useStopsQuery } from "@/hooks/use-api";
import { useDebounce, useHydrated } from "@/hooks/use-debounce";
import { useGeolocation } from "@/hooks/use-geolocation";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useUiStore } from "@/stores/ui-store";
import { formatNumber } from "@/lib/utils/format";

const RADIUS_OPTIONS = [500, 1000, 2000, 5000];

/** Halte explorer: name search or nearby-by-GPS mode, with a synchronised map. */
export function StopsExplorer() {
  const hydrated = useHydrated();
  const pageSize = usePreferencesStore((state) => state.pageSize);
  const nearbyRadius = usePreferencesStore((state) => state.nearbyRadius);
  const setNearbyRadius = usePreferencesStore((state) => state.setNearbyRadius);
  const activeStopId = useUiStore((state) => state.activeStopId);
  const setActiveStopId = useUiStore((state) => state.setActiveStopId);

  const [term, setTerm] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [nearMode, setNearMode] = React.useState(false);

  const debounced = useDebounce(term, 350);
  const query = debounced.trim();
  const geolocation = useGeolocation();

  React.useEffect(() => {
    setPage(1);
  }, [query]);

  const listQuery = useStopsQuery({
    q: query || undefined,
    page,
    perPage: pageSize,
    enabled: !nearMode,
  });

  const nearbyQuery = useNearbyStopsQuery(geolocation.position, {
    radius: nearbyRadius,
    limit: 50,
    enabled: nearMode,
  });

  const active = nearMode ? nearbyQuery : listQuery;
  const items: StopListItem[] = nearMode
    ? (nearbyQuery.data?.items ?? [])
    : (listQuery.data?.items ?? []);
  const meta = nearMode ? undefined : listQuery.data?.meta;
  const initialLoading = active.isFetching && items.length === 0;
  const viewRadius = hydrated ? nearbyRadius : RADIUS_OPTIONS[1];

  const enableNearby = async () => {
    setNearMode(true);
    setActiveStopId(null);
    if (!geolocation.position) await geolocation.request();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Halte TransJakarta"
        description="Cari halte berdasarkan nama atau kode, atau gunakan posisi Anda untuk melihat halte terdekat dari data GTFS."
      />

      <Card className="space-y-3 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={term}
              onChange={(event) => {
                setNearMode(false);
                setTerm(event.target.value);
              }}
              placeholder="Cari nama atau kode halte…"
              className="pl-9 pr-9"
              aria-label="Cari halte"
            />
            {term ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setTerm("")}
                aria-label="Bersihkan pencarian"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              >
                <X className="size-4" />
              </Button>
            ) : null}
          </div>

          <Button
            type="button"
            variant={nearMode ? "default" : "outline"}
            onClick={() => (nearMode ? setNearMode(false) : void enableNearby())}
            disabled={geolocation.loading}
          >
            <LocateFixed className="size-4" />
            {geolocation.loading
              ? "Mengambil lokasi…"
              : nearMode
                ? "Kembali ke pencarian"
                : "Gunakan lokasi saya"}
          </Button>
        </div>

        {nearMode ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Label htmlFor="nearby-radius" className="text-xs text-muted-foreground">
                Radius
              </Label>
              <Select
                value={String(viewRadius)}
                onValueChange={(value) => setNearbyRadius(Number(value))}
              >
                <SelectTrigger id="nearby-radius" className="h-9 w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RADIUS_OPTIONS.map((radius) => (
                    <SelectItem key={radius} value={String(radius)}>
                      {radius >= 1000 ? `${radius / 1000} km` : `${radius} m`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="basis-full text-xs text-muted-foreground sm:basis-auto">
              Posisi dibaca di browser dan hanya dikirim sebagai parameter ke API aplikasi ini.
            </p>
            {geolocation.error ? (
              <p className="basis-full text-xs text-destructive">{geolocation.error}</p>
            ) : null}
          </div>
        ) : null}

        {meta ? (
          <p className="text-xs text-muted-foreground">{formatNumber(meta.total)} halte cocok</p>
        ) : null}

      </Card>

      <Card className="overflow-hidden">
        <StopsMap
          stops={items}
          userPosition={nearMode ? geolocation.position : null}
          activeStopId={activeStopId}
          onSelect={(id) => setActiveStopId(id)}
          className="rounded-none border-0 border-b sm:h-[24rem]"
        />

        <div className="border-b border-border px-4 py-2.5">
          <p className="text-xs font-medium text-muted-foreground">
            {nearMode
              ? `Halte dalam radius ${viewRadius / 1000} km (${items.length} hasil)`
              : "Hasil pencarian"}
          </p>
        </div>

        {initialLoading ? (
          <div className="p-4">
            <ListSkeleton />
          </div>
        ) : active.isError ? (
          <div className="p-4">
            <ErrorState
              message={active.error instanceof Error ? active.error.message : undefined}
              onRetry={() => void active.refetch()}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title={nearMode ? "Tidak ada halte di sekitar" : "Halte tidak ditemukan"}
              description={
                nearMode
                  ? "Perbesar radius pencarian atau aktifkan kembali lokasi Anda."
                  : `Tidak ada halte yang cocok dengan “${query}”. Coba kata kunci lain.`
              }
              action={
                nearMode ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setNearbyRadius(Math.min(5000, viewRadius * 2))}
                  >
                    Perbesar radius
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => setTerm("")}>
                    Bersihkan pencarian
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((stop) => (
              <li key={stop.id}>
                <StopRow
                  stop={stop}
                  active={stop.id === activeStopId}
                  className="hover:bg-muted"
                />
              </li>
            ))}
          </ul>
        )}

        {meta ? (
          <div className="px-4 pb-4">
            <PaginationBar
              page={meta.page}
              totalPages={meta.total_pages}
              total={meta.total}
              perPage={meta.per_page}
              onPageChange={setPage}
              busy={listQuery.isFetching}
            />
          </div>
        ) : null}
      </Card>


      <StaticDataDisclaimer />
      <AttributionNote attribution={meta?.attribution} />
    </div>
  );
}
