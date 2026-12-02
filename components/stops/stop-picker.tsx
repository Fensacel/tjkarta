"use client";

import * as React from "react";
import { Check, LocateFixed, MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useDebounce } from "@/hooks/use-debounce";
import { useGeolocation } from "@/hooks/use-geolocation";
import { useNearbyStopsQuery, useStopsQuery } from "@/hooks/use-api";
import { cn } from "@/lib/utils/cn";
import { formatDistance } from "@/lib/utils/format";

interface StopPickerProps {
  label: string;
  value: string | null;
  valueLabel?: string | null;
  onSelect: (stop: { id: string; name: string }) => void;
  placeholder?: string;
  allowNearby?: boolean;
}

/**
 * Searchable halte selector. Searching uses the API search endpoint; the
 * optional nearby mode asks for browser geolocation and ranks by distance.
 */
export function StopPicker({
  label,
  value,
  valueLabel,
  onSelect,
  placeholder = "Pilih halte",
  allowNearby = false,
}: StopPickerProps) {
  const [open, setOpen] = React.useState(false);
  const [term, setTerm] = React.useState("");
  const [useNearby, setUseNearby] = React.useState(false);
  const debounced = useDebounce(term, 300);
  const query = debounced.trim();

  const geolocation = useGeolocation();

  const search = useStopsQuery({
    q: query || undefined,
    perPage: 25,
    enabled: open && !useNearby,
  });

  const nearby = useNearbyStopsQuery(useNearby ? geolocation.position : null, {
    radius: 2000,
    limit: 25,
    enabled: open && useNearby,
  });

  React.useEffect(() => {
    if (!open) {
      setTerm("");
      setUseNearby(false);
    }
  }, [open]);

  const onNearby = async () => {
    setUseNearby(true);
    if (!geolocation.position) await geolocation.request();
  };

  const items = useNearby
    ? (nearby.data?.items ?? []).map((stop) => ({
        ...stop,
        distance_m: stop.distance_m as number | undefined,
      }))
    : (search.data?.items ?? []).map((stop) => ({
        ...stop,
        distance_m: undefined as number | undefined,
      }));

  const loading = useNearby ? nearby.isFetching : search.isFetching;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        className="h-auto w-full justify-start gap-3 px-3 py-2.5 text-left font-normal"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
          <MapPin className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </span>
          <span
            className={cn(
              "block truncate text-sm",
              value ? "font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            {valueLabel ?? (value ? value : placeholder)}
          </span>
        </span>
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="h-[85dvh] gap-3 p-0 sm:h-full sm:max-w-md">
          <SheetHeader className="px-5 pt-5">
            <SheetTitle>{label}</SheetTitle>
            <SheetDescription>
              {useNearby
                ? "Halte diurutkan berdasarkan jarak dari posisi Anda (radius 2 km)."
                : "Cari berdasarkan nama atau kode halte."}
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-2 px-5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={term}
                onChange={(event) => {
                  setUseNearby(false);
                  setTerm(event.target.value);
                }}
                placeholder="Cari halte…"
                className="pl-9"
                aria-label="Cari halte"
              />
            </div>

            {allowNearby ? (
              <Button
                type="button"
                variant={useNearby ? "default" : "secondary"}
                size="sm"
                onClick={onNearby}
                disabled={geolocation.loading}
                className="w-full"
              >
                <LocateFixed className="size-4" />
                {geolocation.loading ? "Mengambil lokasi…" : "Gunakan lokasi saya"}
              </Button>
            ) : null}

            {geolocation.error && useNearby ? (
              <p className="text-xs text-destructive">{geolocation.error}</p>
            ) : null}
          </div>

          <ScrollArea className="flex-1 px-2 pb-6">
            {loading && items.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                Memuat halte…
              </p>
            ) : items.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                {useNearby
                  ? "Belum ada halte dalam radius ini."
                  : "Tidak ada halte yang cocok."}
              </p>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {items.map((stop) => (
                  <li key={stop.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelect({ id: stop.id, name: stop.name });
                        setOpen(false);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {stop.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {stop.code ? `Kode ${stop.code} • ` : ""}
                          {typeof stop.distance_m === "number"
                            ? formatDistance(stop.distance_m)
                            : `${stop.lat.toFixed(5)}, ${stop.lng.toFixed(5)}`}
                        </span>
                      </span>
                      {stop.id === value ? (
                        <Check className="size-4 shrink-0 text-primary" />
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </>
  );
}