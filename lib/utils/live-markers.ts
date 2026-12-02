import L from "leaflet";
import type { LiveRoute, LiveVehicle } from "@/types/transjakarta";

/**
 * Marker/canvas helpers for the simulated fleet layer.
 *
 * Markers stay deliberately small: a route-coloured 3D bus icon. Nothing here
 * encodes GPS or ETA data - the bus orientation only shows direction of travel
 * along the GTFS corridor.
 */

/** Hit area of a single vehicle marker, in px. */
export const VEHICLE_MARKER_SIZE = 28;

/** HTML escape for values injected into Leaflet's string based icons. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Compact bus marker. `--tj-veh` carries the corridor colour and the bus body
 * is rotated by the animation loop, so its front indicates the travel direction.
 */
export function vehicleMarkerIcon(color: string): L.DivIcon {
  return L.divIcon({
    className: "",
    html:
      `<span class="tj-veh" style="--tj-veh:${escapeHtml(color)}" data-selected="false">` +
      '<span class="tj-veh__body"><span class="tj-veh__shell">' +
      '<span class="tj-veh__windshield"></span><span class="tj-veh__rear-window"></span>' +
      "</span></span></span>",
    iconSize: [VEHICLE_MARKER_SIZE, VEHICLE_MARKER_SIZE],
    iconAnchor: [VEHICLE_MARKER_SIZE / 2, VEHICLE_MARKER_SIZE / 2],
    tooltipAnchor: [0, -12],
  });
}

/**
 * Cluster bubble. The count is read straight from the cluster group, so the
 * number always matches the vehicles that are actually on screen.
 */
export function clusterIcon(count: number): L.DivIcon {
  const size = count < 10 ? 30 : count < 100 ? 36 : 42;
  const tone = count < 10 ? "sm" : count < 100 ? "md" : "lg";

  return L.divIcon({
    className: "",
    html: `<span class="tj-cluster" data-size="${tone}" data-auto="true">${count}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

/** Hover label: fleet id, corridor and direction. No invented telemetry. */
export function vehicleTooltipHtml(vehicle: LiveVehicle, route: LiveRoute | undefined): string {
  const corridor = route ? `${route.shortName} · ${route.longName}` : vehicle.shortName;
  const direction = vehicle.direction === "ke" ? "arah berangkat" : "arah kembali";

  return (
    `<span class="tj-veh-tooltip__title">${escapeHtml(vehicle.plate)}</span>` +
    `<span class="tj-veh-tooltip__meta">${escapeHtml(corridor)}</span>` +
    `<span class="tj-veh-tooltip__meta">${escapeHtml(direction)}</span>`
  );
}
