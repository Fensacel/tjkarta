"use client";

import Link from "next/link";
import { Bus, Heart, MapPin } from "lucide-react";
import { EmptyState } from "@/components/common/states";
import { RouteBadge } from "@/components/common/route-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useHydrated } from "@/hooks/use-debounce";
import { useFavoritesStore } from "@/stores/favorites-store";
import { useRecentsStore } from "@/stores/recents-store";
import { formatRelativeTime } from "@/lib/utils/format";

/** Saved routes and halte plus recently viewed items (localStorage only). */
export function FavoritesPanel() {
  const hydrated = useHydrated();
  const routes = useFavoritesStore((state) => state.routes);
  const stops = useFavoritesStore((state) => state.stops);
  const removeRoute = useFavoritesStore((state) => state.removeRoute);
  const removeStop = useFavoritesStore((state) => state.removeStop);
  const recentRoutes = useRecentsStore((state) => state.routes);
  const recentStops = useRecentsStore((state) => state.stops);

  if (!hydrated) {
    return (
      <Card className="p-5">
        <p className="text-sm text-muted-foreground">Memuat simpanan…</p>
      </Card>
    );
  }

  const isEmpty =
    routes.length === 0 &&
    stops.length === 0 &&
    recentRoutes.length === 0 &&
    recentStops.length === 0;

  if (isEmpty) {
    return (
      <EmptyState
        title="Belum ada simpanan"
        description="Tandai rute dan halte dengan ikon hati agar cepat diakses di perangkat ini."
        action={
          <Button asChild size="sm" variant="outline">
            <Link href="/routes">
              <Bus className="size-4" />
              Jelajahi rute
            </Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h2 className="flex items-center gap-1.5 font-display text-sm font-semibold">
          <Heart className="size-4 text-primary" />
          Rute disimpan
          <span className="text-xs font-normal text-muted-foreground">({routes.length})</span>
        </h2>
        {routes.length === 0 ? (
          <p className="text-xs text-muted-foreground">Belum ada rute disimpan.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {routes.map((route) => (
              <li
                key={route.id}
                className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5"
              >
                <RouteBadge
                  shortName={route.short_name}
                  color={route.color}
                  textColor={route.text_color}
                />
                <Link
                  href={`/routes/${encodeURIComponent(route.id)}`}
                  className="min-w-0 flex-1 truncate text-sm font-medium hover:underline"
                >
                  {route.long_name}
                </Link>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Hapus ${route.short_name} dari simpanan`}
                  onClick={() => removeRoute(route.id)}
                >
                  <Heart className="size-4 fill-primary text-primary" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="flex items-center gap-1.5 font-display text-sm font-semibold">
          <MapPin className="size-4 text-primary" />
          Halte disimpan
          <span className="text-xs font-normal text-muted-foreground">({stops.length})</span>
        </h2>
        {stops.length === 0 ? (
          <p className="text-xs text-muted-foreground">Belum ada halte disimpan.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {stops.map((stop) => (
              <li
                key={stop.id}
                className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5"
              >
                <Link
                  href={`/stops/${encodeURIComponent(stop.id)}`}
                  className="min-w-0 flex-1 truncate text-sm font-medium hover:underline"
                >
                  {stop.name}
                </Link>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Hapus ${stop.name} dari simpanan`}
                  onClick={() => removeStop(stop.id)}
                >
                  <Heart className="size-4 fill-primary text-primary" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-sm font-semibold">Terakhir dilihat</h2>
        {recentRoutes.length === 0 && recentStops.length === 0 ? (
          <p className="text-xs text-muted-foreground">Belum ada riwayat.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {recentRoutes.map((route) => (
              <li key={route.id}>
                <Link
                  href={`/routes/${encodeURIComponent(route.id)}`}
                  className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs transition-colors hover:bg-muted"
                >
                  <RouteBadge
                    shortName={route.short_name}
                    color={route.color}
                    textColor={route.text_color}
                    size="sm"
                  />
                  <span className="max-w-40 truncate">{route.long_name}</span>
                  <span className="text-muted-foreground">
                    {formatRelativeTime(route.viewedAt)}
                  </span>
                </Link>
              </li>
            ))}
            {recentStops.map((stop) => (
              <li key={stop.id}>
                <Link
                  href={`/stops/${encodeURIComponent(stop.id)}`}
                  className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs transition-colors hover:bg-muted"
                >
                  <MapPin className="size-3.5 text-muted-foreground" />
                  <span className="max-w-40 truncate">{stop.name}</span>
                  <span className="text-muted-foreground">
                    {formatRelativeTime(stop.viewedAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
