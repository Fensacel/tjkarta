/** Path constants for the official TransJakarta GTFS endpoints. */
export const ENDPOINTS = {
  routes: "/api/v1/transjakarta/rute",
  route: (id: string) => `/api/v1/transjakarta/rute/${encodeURIComponent(id)}`,
  stops: "/api/v1/transjakarta/halte",
  nearbyStops: "/api/v1/transjakarta/halte/nearby",
  stop: (id: string) => `/api/v1/transjakarta/halte/${encodeURIComponent(id)}`,
  fares: "/api/v1/transjakarta/tarif",
  schedules: "/api/v1/transjakarta/jadwal",
} as const;

/** Cache tags used for on-demand revalidation. */
export const CACHE_TAGS = {
  routes: "transjakarta:routes",
  stops: "transjakarta:stops",
  fares: "transjakarta:fares",
  schedules: "transjakarta:schedules",
} as const;

/** Revalidation windows in seconds, tuned to static GTFS data. */
export const REVALIDATE = {
  routes: 60 * 30,
  stops: 60 * 30,
  fares: 60 * 60,
  schedules: 60 * 30,
} as const;

/** Maximum page size accepted by the upstream API. */
export const MAX_PER_PAGE = 100;

/** Total number of routes published in the feed. */
export const TOTAL_ROUTES_IN_FEED = 240;