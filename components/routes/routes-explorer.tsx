"use client";

import * as React from "react";
import Link from "next/link";
import { Bus, LayoutGrid, List, MapPin, Search, X } from "lucide-react";
import { AttributionNote, StaticDataDisclaimer } from "@/components/common/attribution-note";
import { PageHeader } from "@/components/common/page-header";
import { PaginationBar } from "@/components/common/pagination-bar";
import { RouteCard } from "@/components/routes/route-card";
import { RouteBadge, ServiceTypeBadge } from "@/components/common/route-badge";
import { CardGridSkeleton, EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useRoutesQuery } from "@/hooks/use-api";
import { useDebounce, useHydrated } from "@/hooks/use-debounce";
import { usePreferencesStore } from "@/stores/preferences-store";
import { formatNumber } from "@/lib/utils/format";

/** Route explorer: debounced search, grid/list layouts, API driven pagination. */
export function RoutesExplorer() {
  const hydrated = useHydrated();
  const pageSize = usePreferencesStore((state) => state.pageSize);
  const routeView = usePreferencesStore((state) => state.routeView);
  const setRouteView = usePreferencesStore((state) => state.setRouteView);

  const [term, setTerm] = React.useState("");
  const [page, setPage] = React.useState(1);
  const debounced = useDebounce(term, 350);
  const query = debounced.trim();

  React.useEffect(() => {
    setPage(1);
  }, [query]);

  const { data, isFetching, isError, error, refetch } = useRoutesQuery({
    q: query || undefined,
    page,
    perPage: pageSize,
  });

  const items = data?.items ?? [];
  const meta = data?.meta;
  // Persisted preference is only trustworthy after hydration, so fall back to
  // the grid on the first render to keep server and client markup identical.
  const view = hydrated ? routeView : "grid";
  const initialLoading = isFetching && items.length === 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Rute TransJakarta"
        description="Cari koridor BRT, Mikrotrans, Transjabodetabek, dan layanan lain berdasarkan nomor atau nama rute."
      />

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Cari nomor atau nama rute…"
            className="pl-9 pr-9"
            aria-label="Cari rute"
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

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-muted p-1">
            <Button
              type="button"
              variant={routeView === "grid" ? "secondary" : "ghost"}
              size="icon-sm"
              aria-label="Tampilan kisi"
              aria-pressed={routeView === "grid"}
              onClick={() => setRouteView("grid")}
            >
              <LayoutGrid className="size-4" />
            </Button>
            <Button
              type="button"
              variant={routeView === "list" ? "secondary" : "ghost"}
              size="icon-sm"
              aria-label="Tampilan daftar"
              aria-pressed={routeView === "list"}
              onClick={() => setRouteView("list")}
            >
              <List className="size-4" />
            </Button>
          </div>

          {meta ? (
            <span className="hidden text-xs text-muted-foreground sm:block">
              {formatNumber(meta.total)} rute
            </span>
          ) : null}
        </div>
      </Card>

      {initialLoading ? (
        view === "grid" ? (
          <CardGridSkeleton count={6} />
        ) : (
          <ListSkeleton />
        )
      ) : isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : undefined}
          onRetry={() => void refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="Rute tidak ditemukan"
          description={`Tidak ada rute yang cocok dengan “${query}”. Coba nomor koridor (mis. 1, 6, M1) atau nama jalan.`}
          action={
            <Button variant="outline" size="sm" onClick={() => setTerm("")}>
              Bersihkan pencarian
            </Button>
          }
        />
      ) : view === "grid" ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((route) => (
            <RouteCard key={route.id} route={route} />
          ))}
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {items.map((route) => (
            <li key={route.id}>
              <Link
                href={`/routes/${encodeURIComponent(route.id)}`}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60"
              >
                <RouteBadge
                  shortName={route.short_name}
                  color={route.color}
                  textColor={route.text_color}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{route.long_name}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <ServiceTypeBadge description={route.description} />
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3" />
                      {route.jumlah_halte} halte
                    </span>
                  </span>
                </span>
                <Bus className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {isFetching && !initialLoading ? (
        <p className="text-center text-xs text-muted-foreground">Memperbarui hasil…</p>
      ) : null}

      {meta ? (
        <PaginationBar
          page={meta.page}
          totalPages={meta.total_pages}
          total={meta.total}
          perPage={meta.per_page}
          onPageChange={setPage}
          busy={isFetching}
        />
      ) : null}


      <StaticDataDisclaimer />
      <AttributionNote attribution={meta?.attribution} />
    </div>
  );
}
