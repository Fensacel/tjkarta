"use client";

import * as React from "react";
import { MapView } from "@/components/map/map-view";
import type { MapLine, MapMarkerItem } from "@/components/map/map-canvas";
import { JAKARTA_CENTER, latLngBounds } from "@/lib/utils/geo";
import { routeColor, withAlpha } from "@/lib/utils/route-color";
import type { RouteDetail } from "@/types/transjakarta";

/**
 * Route geometry as published in the GTFS feed: an ordered list of halte per
 * direction. Points are connected stop-to-stop, so the drawn path is an
 * approximation of the real corridor alignment, which is stated in the UI.
 */
export function RouteMap({ route, className }: { route: RouteDetail; className?: string }) {
  const color = routeColor(route.color);

  const { lines, markers, bounds } = React.useMemo(() => {
    const forward = [...route.halte.ke].sort((a, b) => a.stop_sequence - b.stop_sequence);
    const backward = [...route.halte.kembali].sort(
      (a, b) => a.stop_sequence - b.stop_sequence,
    );

    const nextLines: MapLine[] = [];
    if (forward.length > 1) {
      nextLines.push({
        id: "ke",
        positions: forward.map((stop) => [stop.lat, stop.lng] as [number, number]),
        color,
        weight: 4,
      });
    }
    if (backward.length > 1) {
      nextLines.push({
        id: "kembali",
        positions: backward.map((stop) => [stop.lat, stop.lng] as [number, number]),
        color: withAlpha(route.color, 0.75),
        dashed: true,
        weight: 3,
      });
    }

    const seen = new Map<string, MapMarkerItem>();
    for (const stop of [...forward, ...backward]) {
      if (seen.has(stop.stop_id)) continue;
      seen.set(stop.stop_id, {
        id: stop.stop_id,
        lat: stop.lat,
        lng: stop.lng,
        label: stop.name,
        description: `Halte ke-${stop.stop_sequence} • rute ${route.short_name}`,
        href: `/stops/${encodeURIComponent(stop.stop_id)}`,
      });
    }

    const points = [...seen.values()].map((marker) => ({
      lat: marker.lat,
      lng: marker.lng,
    }));

    return {
      lines: nextLines,
      markers: [...seen.values()],
      bounds: latLngBounds(points),
    };
  }, [route, color]);

  return (
    <div className="space-y-2">
      <MapView
        center={[JAKARTA_CENTER.lat, JAKARTA_CENTER.lng]}
        zoom={12}
        bounds={bounds}
        lines={lines}
        markers={markers}
        cluster={markers.length > 60}
        className={className}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1 w-5 rounded-full" style={{ backgroundColor: color }} />
          Arah berangkat (ke) • {route.halte.ke.length} halte
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-1 w-5 rounded-full opacity-75"
            style={{
              backgroundColor: color,
              backgroundImage:
                "repeating-linear-gradient(90deg, transparent 0 3px, hsl(var(--background)) 3px 6px)",
            }}
          />
          Arah kembali (kembali) • {route.halte.kembali.length} halte
        </span>
        <span className="basis-full">
          Jalur ditarik lurus antar halte sesuai urutan GTFS, bukan mengikuti geometri
          jalan.
        </span>
      </div>
    </div>
  );
}