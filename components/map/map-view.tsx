"use client";

import dynamic from "next/dynamic";
import type { MapCanvasProps } from "@/components/map/map-canvas";

/**
 * Leaflet only works in the browser, so the canvas is loaded dynamically with
 * `ssr: false`. Every consumer imports `MapView` instead of the canvas directly.
 */
const MapCanvas = dynamic(() => import("@/components/map/map-canvas"), {
  ssr: false,
  loading: () => (
    <div className="h-[22rem] w-full animate-pulse rounded-2xl border border-border bg-muted sm:h-[26rem]" />
  ),
});

export function MapView(props: MapCanvasProps) {
  return <MapCanvas {...props} />;
}