"use client";

import * as React from "react";
import Link from "next/link";
import { Heart, MapPin } from "lucide-react";
import { ServiceTypeBadge, RouteBadge } from "@/components/common/route-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { useFavoritesStore } from "@/stores/favorites-store";
import { useHydrated } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils/cn";
import type { RouteSummary } from "@/types/transjakarta";

/** Explorer card for a single route, with a favourite toggle. */
export function RouteCard({
  route,
  className,
}: {
  route: RouteSummary;
  className?: string;
}) {
  const hydrated = useHydrated();
  const favorite = useFavoritesStore((state) => state.routes.some((r) => r.id === route.id));
  const toggleRoute = useFavoritesStore((state) => state.toggleRoute);

  const onToggle = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const added = toggleRoute({
      id: route.id,
      short_name: route.short_name,
      long_name: route.long_name,
      description: route.description,
      color: route.color,
      text_color: route.text_color,
      jumlah_halte: route.jumlah_halte,
      addedAt: Date.now(),
    });
    toast.success(added ? "Rute disimpan" : "Rute dihapus dari simpanan", {
      description: `Koridor ${route.short_name} — ${route.long_name}`,
    });
  };

  return (
    <Card
      className={cn(
        "group relative p-4 transition-shadow hover:shadow-card-hover sm:p-5",
        className,
      )}
    >
      <Link
        href={`/routes/${encodeURIComponent(route.id)}`}
        className="flex items-start gap-3"
      >
        <RouteBadge
          shortName={route.short_name}
          color={route.color}
          textColor={route.text_color}
          size="lg"
        />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-display text-sm font-semibold leading-snug">
            {route.long_name}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <ServiceTypeBadge description={route.description} />
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3" />
              {route.jumlah_halte} halte
            </span>
          </div>
        </div>
      </Link>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onToggle}
        aria-label={favorite ? "Hapus dari simpanan" : "Simpan rute"}
        aria-pressed={favorite}
        className="absolute right-3 top-3 text-muted-foreground hover:text-primary"
      >
        <Heart className={cn("size-4", hydrated && favorite && "fill-primary text-primary")} />
      </Button>
    </Card>
  );
}