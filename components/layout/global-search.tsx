"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bus, Loader2, MapPin, Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useDebounce } from "@/hooks/use-debounce";
import { useRoutesQuery, useStopsQuery } from "@/hooks/use-api";
import { useUiStore } from "@/stores/ui-store";
import { routeBadgeStyle } from "@/lib/utils/route-color";

/** Cmd/Ctrl+K palette for jumping to a route or a stop by name. */
export function GlobalSearch() {
  const router = useRouter();
  const open = useUiStore((state) => state.searchOpen);
  const setOpen = useUiStore((state) => state.setSearchOpen);
  const [term, setTerm] = React.useState("");
  const debounced = useDebounce(term, 300);
  const query = debounced.trim();

  const routes = useRoutesQuery({ q: query || undefined, perPage: 6, enabled: open });
  const stops = useStopsQuery({ q: query || undefined, perPage: 6, enabled: open });

  React.useEffect(() => {
    if (!open) setTerm("");
  }, [open]);

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(!useUiStore.getState().searchOpen);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setOpen]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const loading = routes.isFetching || stops.isFetching;
  const routeItems = routes.data?.items ?? [];
  const stopItems = stops.data?.items ?? [];
  const hasResults = routeItems.length > 0 || stopItems.length > 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="top-[15%] max-w-xl translate-y-0 gap-3 p-4">
        <DialogTitle className="sr-only">Pencarian rute dan halte</DialogTitle>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Cari koridor, nama rute, atau halte…"
            className="h-11 pl-9 pr-9"
            aria-label="Kata kunci pencarian"
          />
          {loading ? (
            <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          ) : null}
        </div>

        <ScrollArea className="max-h-[55dvh]">
          {!query ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              Ketik nama koridor (mis. <span className="font-medium">1</span>,{" "}
              <span className="font-medium">M1</span>) atau nama halte.
            </p>
          ) : !loading && !hasResults ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              Tidak ada hasil untuk “{query}”.
            </p>
          ) : (
            <div className="flex flex-col gap-1 p-1">
              {routeItems.length > 0 ? (
                <p className="px-2 pb-1 pt-2 text-xs font-medium text-muted-foreground">
                  Rute
                </p>
              ) : null}
              {routeItems.map((route) => (
                <button
                  key={route.id}
                  type="button"
                  onClick={() => go(`/routes/${encodeURIComponent(route.id)}`)}
                  className="flex items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-muted"
                >
                  <span
                    className="grid h-7 min-w-11 shrink-0 place-items-center rounded-lg px-2 text-xs font-semibold"
                    style={routeBadgeStyle(route.color, route.text_color)}
                  >
                    {route.short_name}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {route.long_name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {route.description} • {route.jumlah_halte} halte
                    </span>
                  </span>
                  <Bus className="size-4 shrink-0 text-muted-foreground" />
                </button>
              ))}

              {stopItems.length > 0 ? (
                <p className="px-2 pb-1 pt-3 text-xs font-medium text-muted-foreground">
                  Halte
                </p>
              ) : null}
              {stopItems.map((stop) => (
                <button
                  key={stop.id}
                  type="button"
                  onClick={() => go(`/stops/${encodeURIComponent(stop.id)}`)}
                  className="flex items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-muted"
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                    <MapPin className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {stop.name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {stop.code ? `Kode ${stop.code} • ` : ""}
                      {stop.lat.toFixed(5)}, {stop.lng.toFixed(5)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>

        <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
          <span>Data statis GTFS TransJakarta</span>
          <Link
            href="/stops"
            onClick={() => setOpen(false)}
            className="font-medium text-primary hover:underline"
          >
            Lihat semua halte
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}