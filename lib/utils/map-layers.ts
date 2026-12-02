import type { IncidentSeverity } from "@/types/ops";

/**
 * Map layer types shared by the dashboard, the live page and the Leaflet map.
 *
 * They live in their own module so screens can import them without pulling
 * Leaflet (which touches `window`) into the server bundle.
 */
export interface MapLayers {
  vehicles: boolean;
  routes: boolean;
  stops: boolean;
  incidents: boolean;
}

export const DEFAULT_MAP_LAYERS: MapLayers = {
  vehicles: true,
  routes: true,
  stops: true,
  incidents: true,
};

/**
 * Incident marker placed from the operational database. Coordinates are the
 * reported location of the disruption; incidents without a reported location are
 * never drawn.
 */
export interface MapIncidentMarker {
  id: string;
  code: string;
  label: string;
  severity: IncidentSeverity;
  lat: number;
  lng: number;
}