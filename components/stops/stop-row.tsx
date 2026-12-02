"use client";

import * as React from "react";
import Link from "next/link";
import { Heart, MapPin, Navigation } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useHydrated } from "@/hooks/use-debounce";
import { useFavoritesStore } from "@/stores/favorites-store";
import { cn } from "@/lib/utils/cn";
import { formatDistance } from "@/lib/utils/format";
import type { StopSummary } from "@/types/transjakarta";

export interface StopListItem extends StopSummary {
  distance_m?: number;
}

/** Compact halte row used by the explorer, nearby list and route details. */
export function StopRow({
  stop,
  href,
  active = false,
  className,
}: {
  stop: StopListItem;
  href?: string;
  active?: boolean;
  className?: string;
}) {
  const hydrated = useHydrated();
  const favorite = useFavoritesStore((state) => state.stops.some((s) => s.id === stop.id));
  const toggleStop = useFavoritesStore((state) => state.toggleStop);

  const target = href ?? `/stops/${encodeURIComponent(stop.id)}`;

  const onToggle = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const added = toggleStop({
      id: stop.id,
      name: stop.name,
      code: stop.code,
      lat: stop.lat,
      lng: stop.lng,
      addedAt: Date.now(),
    });
    toast.success(added ? "Halte disimpan" : "Halte dihapus dari simpanan", {
      description: stop.name,
    });
  };

  return (
    <div
      className={cn(
        "group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60",
        active && "bg-accent/60",
        className,
      )}
    >
      <Link href={target} className="flex min-w-0 flex-1 items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
          <MapPin className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{stop.name}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {stop.code ? <span>Kode {stop.code}</span> : null}
            <span className="tabular-nums">
              {stop.lat.toFixed(5)}, {stop.lng.toFixed(5)}
            </span>
          </span>
        </span>
      </Link>

      <div className="flex shrink-0 items-center gap-1.5">
        {typeof stop.distance_m === "number" ? (
          <Badge variant="muted" className="gap-1 tabular-nums">
            <Navigation className="size-3" />
            {formatDistance(stop.distance_m)}
          </Badge>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onToggle}
          aria-label={favorite ? "Hapus halte dari simpanan" : "Simpan halte"}
          aria-pressed={favorite}
          className="text-muted-foreground hover:text-primary"
        >
          <Heart className={cn("size-4", hydrated && favorite && "fill-primary text-primary")} />
        </Button>
      </div>
    </div>
  );
}