"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Bus, Heart, MapPin, Wallet } from "lucide-react";
import { AttributionNote, StaticDataDisclaimer } from "@/components/common/attribution-note";
import { PageHeader, SectionHeader } from "@/components/common/page-header";
import { StatBlock } from "@/components/common/route-badge";
import { EmptyState, ErrorState, InlineLoader, ListSkeleton } from "@/components/common/states";
import { RouteMap } from "@/components/map/route-map";
import { RouteIncidentBanner } from "@/components/public/incident-banner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useHydrated } from "@/hooks/use-debounce";
import { useRouteQuery } from "@/hooks/use-api";
import { useFavoritesStore } from "@/stores/favorites-store";
import { useRecentsStore } from "@/stores/recents-store";
import { cn } from "@/lib/utils/cn";
import {
  formatGtfsTime,
  formatHeadway,
  formatNumber,
  formatRupiah,
} from "@/lib/utils/format";
import type { RouteDetail, RouteStop } from "@/types/transjakarta";

function StopList({ stops }: { stops: RouteStop[] }) {
  if (stops.length === 0) {
    return (
      <p className="px-1 py-4 text-sm text-muted-foreground">
        Data halte untuk arah ini tidak tersedia pada umpan GTFS.
      </p>
    );
  }

  return (
    <ol className="space-y-0.5">
      {stops.map((stop, index) => (
        <li key={`${stop.stop_id}-${stop.stop_sequence}`}>
          <Link
            href={`/stops/${encodeURIComponent(stop.stop_id)}`}
            className="flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-muted"
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-semibold tabular-nums text-muted-foreground">
              {index + 1}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm">{stop.name}</span>
            <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
              {stop.stop_sequence}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

function FareSection({ route }: { route: RouteDetail }) {
  if (route.tarif.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Tidak ada entri tarif pada umpan GTFS untuk rute ini.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {route.tarif.map((fare) => (
        <div
          key={fare.id}
          className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2.5"
        >
          <span className="inline-flex items-center gap-2 text-sm">
            <Wallet className="size-4 text-muted-foreground" />
            <span className="text-muted-foreground">{fare.currency}</span>
            <span className="font-medium tabular-nums">{formatRupiah(fare.price)}</span>
          </span>
          <span className="text-xs text-muted-foreground">fare_id {fare.id}</span>
        </div>
      ))}
      <p className="text-xs text-muted-foreground">
        Tarif berasal dari fare_attributes GTFS dan tidak memuat skema tarif terintegrasi,
        diskon, atau tarif khusus hari besar.
      </p>
    </div>
  );
}

function FrequencySection({ route }: { route: RouteDetail }) {
  if (route.frekuensi.length === 0) {
    return (
      <EmptyState
        title="Frekuensi tidak tersedia"
        description="Umpan GTFS tidak memuat frequency.txt untuk rute ini, sehingga interval keberangkatan tidak dapat dihitung."
      />
    );
  }

  const rows = [...route.frekuensi].sort((a, b) =>
    a.start_time.localeCompare(b.start_time),
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 text-left font-medium">
              Mulai
            </th>
            <th scope="col" className="px-3 py-2 text-left font-medium">
              Selesai
            </th>
            <th scope="col" className="px-3 py-2 text-left font-medium">
              Interval
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border bg-card">
          {rows.map((frequency) => (
            <tr key={`${frequency.trip_id}-${frequency.start_time}`}>
              <td className="px-3 py-2 tabular-nums">{formatGtfsTime(frequency.start_time)}</td>
              <td className="px-3 py-2 tabular-nums">{formatGtfsTime(frequency.end_time)}</td>
              <td className="px-3 py-2 tabular-nums">
                {formatHeadway(frequency.headway_secs)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FavoriteButton({ route }: { route: RouteDetail }) {
  const hydrated = useHydrated();
  const isFavorite = useFavoritesStore((state) => state.routes.some((item) => item.id === route.id));
  const toggleRoute = useFavoritesStore((state) => state.toggleRoute);

  return (
    <Button
      variant="outline"
      onClick={() =>
        toggleRoute({
          id: route.id,
          short_name: route.short_name,
          long_name: route.long_name,
          description: route.description,
          color: route.color,
          text_color: route.text_color,
          jumlah_halte: route.jumlah_halte,
          addedAt: Date.now(),
        })
      }
      aria-pressed={hydrated && isFavorite}
    >
      <Heart className={cn("size-4", hydrated && isFavorite && "fill-primary text-primary")} />
      {hydrated && isFavorite ? "Tersimpan" : "Simpan rute"}
    </Button>
  );
}

/** Route detail: header, GTFS-derived stats, map, halte list, fare and headway data. */
export function RouteDetailView({ id }: { id: string }) {
  const routeQuery = useRouteQuery(id);
  const route = routeQuery.data ?? null;
  const addRoute = useRecentsStore((state) => state.addRoute);

  React.useEffect(() => {
    if (!route) return;
    addRoute({
      id: route.id,
      short_name: route.short_name,
      long_name: route.long_name,
      description: route.description,
      color: route.color,
      text_color: route.text_color,
      jumlah_halte: route.jumlah_halte,
    });
  }, [route, addRoute]);

  if (routeQuery.isPending) {
    return (
      <div className="space-y-5">
        <InlineLoader label="Memuat detail rute…" />
        <ListSkeleton count={6} />
      </div>
    );
  }

  if (routeQuery.isError || !route) {
    return (
      <ErrorState
        title="Rute tidak ditemukan"
        message={
          routeQuery.error instanceof Error
            ? routeQuery.error.message
            : `Rute dengan id “${id}” tidak tersedia pada umpan GTFS.`
        }
        onRetry={() => void routeQuery.refetch()}
      />
    );
  }

  const forward = [...route.halte.ke].sort((a, b) => a.stop_sequence - b.stop_sequence);
  const backward = [...route.halte.kembali].sort((a, b) => a.stop_sequence - b.stop_sequence);
  const headways = route.frekuensi.map((item) => item.headway_secs);
  const averageHeadway =
    headways.length > 0
      ? Math.round(headways.reduce((total, value) => total + value, 0) / headways.length)
      : null;
  const planHref =
    forward.length > 1
      ? `/journey-planner?from=${encodeURIComponent(
          forward[0].stop_id,
        )}&to=${encodeURIComponent(forward[forward.length - 1].stop_id)}`
      : null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${route.short_name} — ${route.long_name}`}
        description={route.description}
      >
        <FavoriteButton route={route} />
      </PageHeader>

      <RouteIncidentBanner routeGtfsId={route.id} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatBlock label="Halte unik" value={formatNumber(route.jumlah_halte)} />
        <StatBlock label="Arah berangkat" value={formatNumber(forward.length)} />
        <StatBlock label="Arah kembali" value={formatNumber(backward.length)} />
        <StatBlock
          label="Interval rata-rata"
          value={formatHeadway(averageHeadway)}
          hint={route.frekuensi.length > 0 ? `${route.frekuensi.length} entri frekuensi` : undefined}
        />
      </div>

      <Card className="p-4">
        <SectionHeader
          title="Peta jalur"
          description="Urutan halte dari GTFS, tanpa geometri jalan."
        />
        <RouteMap route={route} />
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2">
            <MapPin className="size-4 text-primary" />
            Daftar halte
          </CardTitle>
          {planHref ? (
            <Button asChild variant="outline" size="sm">
              <Link href={planHref}>
                Rencanakan
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          ) : null}
        </CardHeader>
        <CardContent className="pt-0">
          <Tabs defaultValue="ke">
            <TabsList>
              <TabsTrigger value="ke">Berangkat ({forward.length})</TabsTrigger>
              <TabsTrigger value="kembali">Kembali ({backward.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="ke" className="mt-3">
              <StopList stops={forward} />
            </TabsContent>
            <TabsContent value="kembali" className="mt-3">
              <StopList stops={backward} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="size-4 text-primary" />
              Tarif
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <FareSection route={route} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bus className="size-4 text-primary" />
              Frekuensi
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <FrequencySection route={route} />
          </CardContent>
        </Card>
      </div>

      <StaticDataDisclaimer />
      <AttributionNote />
    </div>
  );
}


