/**
 * Type definitions for the official TransJakarta GTFS API exposed by
 * API Indonesia (https://docs.apiindonesia.id/products/transport-poi).
 *
 * The upstream data is the static GTFS feed published by PT Transportasi
 * Jakarta. It contains no live GPS positions and no per-vehicle telemetry; the
 * road-aligned corridor paths in this module come from the feed's `shapes.txt`.
 */

/** Attribution metadata returned in `meta.attribution` for every response. */
export interface Attribution {
  source: string;
  license: string;
  license_url: string;
  source_url: string;
  attribution_page: string;
  /** "Data diubah: dinormalisasi ke format JSON API Indonesia" */
  notice: string;
}

/** Standard pagination block returned by list endpoints. */
export interface PaginationMeta {
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
  attribution: Attribution;
}

/** Meta block used by unpaginated endpoints (e.g. /tarif, /halte/nearby). */
export interface AttributionOnlyMeta {
  attribution: Attribution;
}

/** Response envelope. */
export interface ApiEnvelope<T, M = PaginationMeta> {
  success: boolean;
  data: T;
  meta: M;
}

/** API error envelope (see https://docs.apiindonesia.id/errors.md). */
export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

/** Service families reported in `description` by the GTFS feed. */
export type ServiceType =
  | "BRT"
  | "Angkutan Umum Integrasi"
  | "Mikrotrans"
  | "Transjabodetabek"
  | "Bus Wisata"
  | string;

export interface RouteSummary {
  id: string;
  short_name: string;
  long_name: string;
  description: ServiceType;
  route_type: number;
  /** Hex colour without leading "#". */
  color: string;
  /** Hex colour without leading "#". */
  text_color: string;
  /** Unique halte across both directions. */
  jumlah_halte: number;
}

export interface RouteFare {
  id: string;
  price: number;
  currency: string;
}

export interface RouteFrequency {
  trip_id: string;
  start_time: string;
  end_time: string;
  headway_secs: number;
}

export interface RouteStop {
  stop_id: string;
  name: string;
  lat: number;
  lng: number;
  stop_sequence: number;
}

export type RouteDirection = "ke" | "kembali";

export interface RouteHalte {
  ke: RouteStop[];
  kembali: RouteStop[];
}

export interface RouteDetail
  extends Omit<RouteSummary, "jumlah_halte"> {
  tarif: RouteFare[];
  frekuensi: RouteFrequency[];
  halte: RouteHalte;
  /** Derived: unique halte across both directions. */
  jumlah_halte: number;
}

/* ------------------------------------------------------------------ */
/* Stops (halte)                                                       */
/* ------------------------------------------------------------------ */

export interface StopSummary {
  id: string;
  code: string | null;
  name: string;
  lat: number;
  lng: number;
  /** GTFS location_type (0 = stop/platform). */
  stop_type: number;
}

export interface NearbyStop extends StopSummary {
  distance_m: number;
}

export interface StopRouteRef {
  route_id: string;
  short_name: string;
  long_name: string;
  /** 0 = "ke" (outbound), 1 = "kembali" (return). */
  direction_id: number;
}

export interface StopDetail extends StopSummary {
  rute: StopRouteRef[];
}

/* ------------------------------------------------------------------ */
/* Fares                                                               */
/* ------------------------------------------------------------------ */

export interface Fare {
  id: string;
  price: number;
  currency: string;
  /** GTFS payment_method (0 = paid on board). */
  payment_method: number;
  /** Allowed transfers; null means the fare covers a single journey. */
  transfers: number | null;
  /** Transfer window in seconds. */
  transfer_duration: number | null;
}

/* ------------------------------------------------------------------ */
/* Schedules                                                           */
/* ------------------------------------------------------------------ */

export interface ScheduleHeadway {
  trip_id: string;
  route_id: string;
  start_time: string;
  end_time: string;
  headway_secs: number;
  exact_times: number;
}

/* ------------------------------------------------------------------ */
/* Client-facing helpers                                               */
/* ------------------------------------------------------------------ */

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

/** Journey planner primitives. */
export interface JourneyLeg {
  route: RouteSummary;
  direction: RouteDirection;
  boardStop: RouteStop;
  alightStop: RouteStop;
  stops: RouteStop[];
  /** Sum of headways totalled, when schedule data exists. */
  headwaySecs: number | null;
  /** Approximate in-vehicle stop count. */
  stopCount: number;
}

export interface JourneyOption {
  id: string;
  legs: JourneyLeg[];
  transfers: number;
  /** Minimum number of stops travelled. */
  totalStops: number;
  /** Static fare estimate in rupiah, when a fare rule matched. */
  fareIdr: number | null;
  fareIds: string[];
  /** Only set when schedule data covers every leg. */
  estimatedDurationMinutes: number | null;
  /** True when every leg has headway data. */
  durationIsEstimate: boolean;
  stops: RouteStop[];
}

export interface JourneySearchResult {
  from: StopSummary;
  to: StopSummary;
  options: JourneyOption[];
  /** Human readable reason when no option is produced. */
  emptyReason?: string;
}

export interface DatasetStats {
  totalRoutes: number;
  totalStops: number;
  serviceTypes: { name: string; count: number }[];
  fareCategories: number;
}

/* ------------------------------------------------------------------ */
/* Simulated live fleet                                                */
/* ------------------------------------------------------------------ */

/** Direction label used across the feed: `ke` = outbound, `kembali` = return. */
export type LiveDirection = RouteDirection;

export interface LiveStopPoint {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

/**
 * One direction of a corridor: the ordered stop pattern published in the GTFS
 * feed, plus the road-aligned shape of the representative trip when available.
 */
export interface LiveCorridor {
  direction: LiveDirection;
  /** Halte in travel order; `geometry` (when present) is drawn in this sequence. */
  stops: LiveStopPoint[];
  /**
   * Road-aligned path from the GTFS shape id of the corridor's representative
   * trip, as `[lat, lng]` pairs. `null` when the feed ships no shape for the
   * corridor, in which case the line falls back to straight stop-to-stop chords.
   */
  geometry: [number, number][] | null;
  /** Polyline length in metres. */
  lengthM: number;
}

export interface LiveRoute {
  id: string;
  shortName: string;
  longName: string;
  /** Service family (BRT, Mikrotrans, ...). */
  service: string;
  /** Hex colour without leading "#". */
  color: string;
  textColor: string;
  /** One entry per available direction; corridors with a single halte are dropped. */
  corridors: LiveCorridor[];
  vehicleCount: number;
}

/**
 * A simulated vehicle. `offsetM` is the distance already travelled along its
 * corridor when the snapshot was generated, so any client can project the
 * position forward deterministically from `LiveSnapshot.generatedAt`.
 */
export interface LiveVehicle {
  id: string;
  routeId: string;
  shortName: string;
  service: string;
  color: string;
  direction: LiveDirection;
  /** Plate-style identifier, e.g. `TJ 1W-03`. */
  plate: string;
  offsetM: number;
  /** Metres per second. */
  speedMps: number;
  /** 0..1 load factor. */
  occupancy: number;
  /** Simulated passengers on board. */
  crowd: number;
  capacity: number;
  /** `Renggang`, `Sedang`, or `Padat`. */
  occupancyLabel: string;
}

export interface LiveSnapshot {
  /** Epoch ms the offsets were planned for; clients animate forward from here. */
  generatedAt: number;
  /** Service family selected for this snapshot, or `Semua`. */
  service: string;
  routes: LiveRoute[];
  vehicles: LiveVehicle[];
  scope: {
    /** Corridors included after filtering. */
    routes: number;
    corridors: number;
    vehicles: number;
    /** Routes in the feed matching the selected service family. */
    matchedRoutes: number;
  };
}
