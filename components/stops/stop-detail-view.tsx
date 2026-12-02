"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Heart, LocateFixed, MapPin } from "lucide-react";
import { AttributionNote, StaticDataDisclaimer } from "@/components/common/attribution-note";
import { PageHeader, SectionHeader } from "@/components/common/page-header";
import { StatBlock } from "@/components/common/route-badge";
import { EmptyState, ErrorState, InlineLoader, ListSkeleton } from "@/components/common/states";
import { StopsMap } from "@/components/map/stops-map";
import { StopRow } from "@/components/stops/stop-row";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useHydrated } from "@/hooks/use-debounce";
import { useGeolocation } from "@/hooks/use-geolocation";
import { useNearbyStopsQuery, useStopQuery } from "@/hooks/use-api";
import { useFavoritesStore } from "@/stores/favorites-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useRecentsStore } from "@/stores/recents-store";
import { cn } from "@/lib/utils/cn";
import { formatDistance } from "@/lib/utils/format";
import type { StopDetail } from "@/types/transjakarta";

const LOCATION_TYPES: Record<number, string> = {
  0: "Peron / halte",
  1: "Stasiun induk",
  2: "Pintu masuk",
  3: "Titik umum",
  4: "Titik pertemuan",
};

/** Group the halte's route references so each corridor is listed once. */
function groupRoutes(stop: StopDetail) {
  const grouped = new Map<string, { id: string; short_name: string; long_name: string; directions: Set<string> }>();

  for (const ref of stop.rute) {
    const existing = grouped.get(ref.route_id);
    const direction = ref.direction_id === 0 ? "ke" : "kembali";
    if (existing) {
      existing.directions.add(direction);
      continue;
    }
    grouped.set(ref.route_id, {
      id: ref.route_id,
      short_name: ref.short_name,
      long_name: ref.long_name,
      directions: new Set([direction]),
    });
  }

  return [...grouped.values()].sort((a, b) =>
    a.short_name.localeCompare(b.short_name, "id-ID", { numeric: true }),
  );
}

function FavoriteButton({ stop }: { stop: StopDetail }) {
  const hydrated = useHydrated();
  const isFavorite = useFavoritesStore((state) => state.stops.some((item) => item.id === stop.id));
  const toggleStop = useFavoritesStore((state) => state.toggleStop);

  return (
    <Button
      variant="outline"
      onClick={() =>
        toggleStop({
          id: stop.id,
          name: stop.name,
          code: stop.code,
          lat: stop.lat,
          lng: stop.lng,
          addedAt: Date.now(),
        })
      }
      aria-pressed={hydrated && isFavorite}
    >
      <Heart className={cn("size-4", hydrated && isFavorite && "fill-primary text-primary")} />
      {hydrated && isFavorite ? "Tersimpan" : "Simpan halte"}
    </Button>
  );
}

/** Halte detail: coordinates, serving corridors, surrounding halte and a map. */
export function StopDetailView({ id }: { id: string }) {
  const hydrated = useHydrated();
  const stopQuery = useStopQuery(id);
  const stop = stopQuery.data ?? null;
  const addStop = useRecentsStore((state) => state.addStop);
  const nearbyRadius = usePreferencesStore((state) => state.nearbyRadius);
  const geolocation = useGeolocation();

  React.useEffect(() => {
    if (!stop) return;
    addStop({ id: stop.id, name: stop.name, code: stop.code });
  }, [stop, addStop]);

  const nearbyQuery = useNearbyStopsQuery(geolocation.position, {
    radius: nearbyRadius,
    limit: 30,
    enabled: hydrated && Boolean(geolocation.position),
  });

  if (stopQuery.isPending) {
    return (
      <div className="space-y-5">
        <InlineLoader label="Memuat detail halte…" />
        <ListSkeleton count={6} />
      </div>
    );
  }

  if (stopQuery.isError || !stop) {
    return (
      <ErrorState
        title="Halte tidak ditemukan"
        message={
          stopQuery.error instanceof Error
            ? stopQuery.error.message
            : `Halte dengan id “${id}” tidak tersedia pada umpan GTFS.`
        }
        onRetry={() => void stopQuery.refetch()}
      />
    );
  }

  const routes = groupRoutes(stop);
  const around = (nearbyQuery.data?.items ?? []).filter((item) => item.id !== stop.id);
  const mapStops = [
    { id: stop.id, name: stop.name, lat: stop.lat, lng: stop.lng, code: stop.code },
    ...around.map((item) => ({
      id: item.id,
      name: item.name,
      lat: item.lat,
      lng: item.lng,
      code: item.code,
      distance_m: item.distance_m,
    })),
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={stop.name}
        description={[
          stop.code ? `Kode ${stop.code}` : null,
          `${stop.lat.toFixed(5)}, ${stop.lng.toFixed(5)}`,
          LOCATION_TYPES[stop.stop_type] ?? `Tipe ${stop.stop_type}`,
        ]
          .filter(Boolean)
          .join(" • ")}
      >
        <FavoriteButton stop={stop} />
        <Button asChild variant="outline">
          <Link href={`/journey-planner?from=${encodeURIComponent(stop.id)}`}>
            Jadikan asal
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatBlock label="Rute melayani" value={routes.length} />
        <StatBlock label="Referensi arah" value={stop.rute.length} />
        <StatBlock label="Kode halte" value={stop.code ?? "—"} />
        <StatBlock
          label="Halte sekitar"
          value={nearbyQuery.data ? around.length : "—"}
          hint={nearbyQuery.data ? `Radius ${formatDistance(nearbyRadius)}` : "Aktifkan lokasi"}
        />
      </div>

      <Card className="p-4">
        <SectionHeader
          title="Peta halte"
          description="Halte ini beserta halte di sekitarnya. Posisi Anda bersifat perkiraan dari browser."
          action={
            <Button
              variant="outline"
              size="sm"
              disabled={geolocation.loading}
              onClick={() => void geolocation.request()}
            >
              <LocateFixed className="size-4" />
              {geolocation.loading ? "Mengambil lokasi…" : "Tampilkan sekitar"}
            </Button>
          }
        />
        <StopsMap
          stops={mapStops}
          userPosition={geolocation.position}
          activeStopId={stop.id}
        />
        {geolocation.error ? (
          <p className="mt-2 text-xs text-destructive">{geolocation.error}</p>
        ) : null}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="size-4 text-primary" />
            Rute yang melayani halte ini
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {routes.length === 0 ? (
            <EmptyState
              title="Belum ada rute"
              description="Umpan GTFS tidak mencatat rute apa pun untuk halte ini."
            />
          ) : (
            <ul className="divide-y divide-border">
              {routes.map((route) => (
                <li key={route.id}>
                  <Link
                    href={`/routes/${encodeURIComponent(route.id)}`}
                    className="flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-muted"
                  >
                    <span className="w-16 shrink-0 text-sm font-semibold tabular-nums">
                      {route.short_name}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                      {route.long_name}
                    </span>
                    <span className="shrink-0 text-[11px] uppercase text-muted-foreground">
                      {[...route.directions].sort().join(" • ")}
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {geolocation.position ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <LocateFixed className="size-4 text-primary" />
              Halte di sekitar
            </CardTitle>
          </CardHeader>
          <CardContent className="px-0 pt-0">
            {nearbyQuery.isPending ? (
              <div className="p-4">
                <ListSkeleton count={4} />
              </div>
            ) : around.length === 0 ? (
              <p className="px-6 pb-2 text-sm text-muted-foreground">
                Tidak ada halte lain dalam radius {formatDistance(nearbyRadius)}.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {around.map((item) => (
                  <li key={item.id}>
                    <StopRow stop={item} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}

      <StaticDataDisclaimer />
      <AttributionNote />

    </div>
  );

}

