"use client";

import * as React from "react";
import { MapView } from "@/components/map/map-view";
import type { MapMarkerItem } from "@/components/map/map-canvas";
import { JAKARTA_CENTER, latLngBounds } from "@/lib/utils/geo";
import { formatDistance } from "@/lib/utils/format";

export interface PlottableStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  code?: string | null;
  distance_m?: number;
}

interface StopsMapProps {
  stops: PlottableStop[];
  userPosition?: { lat: number; lng: number } | null;
  activeStopId?: string | null;
  onSelect?: (id: string) => void;
  onViewChange?: (center: [number, number], zoom: number) => void;
  cluster?: boolean;
  className?: string;
}

/** Plot a set of halte, optionally with the visitor's approximate position. */
export function StopsMap({
  stops,
  userPosition = null,
  activeStopId = null,
  onSelect,
  onViewChange,
  cluster,
  className,
}: StopsMapProps) {
  const { markers, bounds } = React.useMemo(() => {
    const next: MapMarkerItem[] = stops.map((stop) => ({
      id: stop.id,
      lat: stop.lat,
      lng: stop.lng,
      label: stop.name,
      description: [
        stop.code ? `Kode ${stop.code}` : null,
        typeof stop.distance_m === "number" ? formatDistance(stop.distance_m) : null,
      ]
        .filter(Boolean)
        .join(" • "),
      href: `/stops/${encodeURIComponent(stop.id)}`,
      active: stop.id === activeStopId,
    }));

    return {
      markers: next,
      bounds: latLngBounds(next.map((marker) => ({ lat: marker.lat, lng: marker.lng }))),
    };
  }, [stops, activeStopId]);

  return (
    <MapView
      center={[JAKARTA_CENTER.lat, JAKARTA_CENTER.lng]}
      zoom={13}
      bounds={bounds}
      markers={markers}
      userPosition={userPosition}
      cluster={cluster ?? markers.length > 40}
      onMarkerSelect={onSelect}
      onViewChange={onViewChange}
      className={className}
    />
  );
}