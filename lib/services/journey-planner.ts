import { getRoute, getStop, listFares } from "@/lib/services/transjakarta";
import type {
  Fare,
  JourneyLeg,
  JourneyOption,
  JourneySearchResult,
  RouteDetail,
  RouteDirection,
  RouteStop,
} from "@/types/transjakarta";

/**
 * Journey planning on top of static GTFS data.
 *
 * What we can do reliably:
 *  - find routes that call at both stops (direct trips)
 *  - find one-transfer itineraries through a shared stop
 *  - report stop counts, transfer counts and the applicable GTFS fare
 *
 * What we deliberately do NOT do:
 *  - invent bus positions or arrival times
 *  - invent travel time. The feed carries no per-segment travel time and
 *    `headway_secs` is a scheduled frequency, not a ride duration, so
 *    `estimatedDurationMinutes` stays null and the UI shows frequency instead.
 */

const DIRECTIONS: RouteDirection[] = ["ke", "kembali"];

/** Safety caps so a single search cannot fan out into hundreds of API calls. */
const MAX_CANDIDATE_ROUTES = 30;
const MAX_OPTIONS = 8;
const CONCURRENCY = 6;

function sortBySequence(stops: RouteStop[]): RouteStop[] {
  return [...stops].sort((a, b) => a.stop_sequence - b.stop_sequence);
}

function findIndex(stops: RouteStop[], stopId: string): number {
  return stops.findIndex((stop) => stop.stop_id === stopId);
}

function minHeadway(route: RouteDetail): number | null {
  if (route.frekuensi.length === 0) return null;
  return Math.min(...route.frekuensi.map((row) => row.headway_secs));
}

function buildLeg(
  route: RouteDetail,
  direction: RouteDirection,
  boardIndex: number,
  alightIndex: number,
): JourneyLeg {
  const ordered = sortBySequence(route.halte[direction]);
  const stops = ordered.slice(boardIndex, alightIndex + 1);

  return {
    route: {
      id: route.id,
      short_name: route.short_name,
      long_name: route.long_name,
      description: route.description,
      route_type: route.route_type,
      color: route.color,
      text_color: route.text_color,
      jumlah_halte: route.jumlah_halte,
    },
    direction,
    boardStop: ordered[boardIndex],
    alightStop: ordered[alightIndex],
    stops,
    headwaySecs: minHeadway(route),
    stopCount: Math.max(0, alightIndex - boardIndex),
  };
}

/** Resolve the GTFS fare that covers every leg of the itinerary. */
function resolveFare(
  legs: JourneyLeg[],
  routeDetails: Map<string, RouteDetail>,
  faresById: Map<string, Fare>,
): { fareIdr: number | null; fareIds: string[] } {
  const fareIds = new Set<string>();

  for (const leg of legs) {
    const detail = routeDetails.get(leg.route.id);
    if (!detail) continue;
    for (const fare of detail.tarif) fareIds.add(fare.id);
  }

  const knownIds = [...fareIds].filter((id) => faresById.has(id));
  if (knownIds.length === 0) return { fareIdr: null, fareIds: [] };

  const knownPrices = knownIds
    .map((id) => faresById.get(id)?.price)
    .filter((price): price is number => typeof price === "number");

  // A single TransJakarta fare covers the whole journey within the transfer
  // window, so the journey costs the highest single-leg fare.
  return {
    fareIdr: knownPrices.length ? Math.max(...knownPrices) : null,
    fareIds: knownIds,
  };
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function run(): Promise<void> {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index]);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => run()),
  );

  return results;
}

function dedupeStops(stops: RouteStop[]): RouteStop[] {
  const seen = new Set<string>();
  const output: RouteStop[] = [];

  for (const stop of stops) {
    if (seen.has(stop.stop_id)) continue;
    seen.add(stop.stop_id);
    output.push(stop);
  }

  return output;
}

export async function planJourney(
  fromStopId: string,
  toStopId: string,
): Promise<JourneySearchResult> {
  const [from, to] = await Promise.all([getStop(fromStopId), getStop(toStopId)]);

  if (from.id === to.id) {
    return {
      from,
      to,
      options: [],
      emptyReason: "Halte keberangkatan dan tujuan sama. Pilih halte yang berbeda.",
    };
  }

  const fromRouteIds = [...new Set(from.rute.map((entry) => entry.route_id))];
  const toRouteIds = [...new Set(to.rute.map((entry) => entry.route_id))];

  if (fromRouteIds.length === 0 || toRouteIds.length === 0) {
    return {
      from,
      to,
      options: [],
      emptyReason:
        "Salah satu halte tidak memiliki rute yang terdaftar pada data GTFS.",
    };
  }

  const candidateIds = [...new Set([...fromRouteIds, ...toRouteIds])].slice(
    0,
    MAX_CANDIDATE_ROUTES,
  );

  const routeDetails = new Map<string, RouteDetail>();
  await mapLimit(candidateIds, CONCURRENCY, async (routeId) => {
    const detail = await getRoute(routeId);
    routeDetails.set(routeId, detail);
    return detail;
  });

  const fares = await listFares();
  const faresById = new Map(fares.items.map((fare) => [fare.id, fare]));
  const options = new Map<string, JourneyOption>();

  const pushOption = (legs: JourneyLeg[]) => {
    const signature = legs
      .map(
        (leg) =>
          `${leg.route.id}:${leg.direction}:${leg.boardStop.stop_id}>${leg.alightStop.stop_id}`,
      )
      .join("|");

    if (options.has(signature)) return;

    const fare = resolveFare(legs, routeDetails, faresById);
    const totalStops = legs.reduce((sum, leg) => sum + leg.stopCount, 0);

    options.set(signature, {
      id: signature,
      legs,
      transfers: Math.max(0, legs.length - 1),
      totalStops,
      fareIdr: fare.fareIdr,
      fareIds: fare.fareIds,
      // Travel time cannot be derived from this feed; never fabricate it.
      estimatedDurationMinutes: null,
      durationIsEstimate: false,
      stops: dedupeStops(legs.flatMap((leg) => leg.stops)),
    });
  };

  // 1. Direct connections: one route, one direction, board before alight.
  for (const [routeId, detail] of routeDetails) {
    if (!fromRouteIds.includes(routeId) || !toRouteIds.includes(routeId)) continue;

    for (const direction of DIRECTIONS) {
      const ordered = sortBySequence(detail.halte[direction]);
      const boardIndex = findIndex(ordered, from.id);
      const alightIndex = findIndex(ordered, to.id);

      if (boardIndex === -1 || alightIndex === -1) continue;
      if (boardIndex >= alightIndex) continue;

      pushOption([buildLeg(detail, direction, boardIndex, alightIndex)]);
    }
  }

  // 2. One transfer: route A from the origin, route B to the destination,
  //    meeting at a shared stop that appears after boarding on A and before
  //    alighting on B.
  const fromRoutes = [...routeDetails.values()].filter((detail) =>
    fromRouteIds.includes(detail.id),
  );
  const toRoutes = [...routeDetails.values()].filter((detail) =>
    toRouteIds.includes(detail.id),
  );

  for (const routeA of fromRoutes) {
    for (const directionA of DIRECTIONS) {
      const stopsA = sortBySequence(routeA.halte[directionA]);
      const boardIndexA = findIndex(stopsA, from.id);
      if (boardIndexA === -1) continue;

      for (const routeB of toRoutes) {
        if (routeB.id === routeA.id) continue;

        for (const directionB of DIRECTIONS) {
          const stopsB = sortBySequence(routeB.halte[directionB]);
          const alightIndexB = findIndex(stopsB, to.id);
          if (alightIndexB === -1) continue;

          let transferIndexA = -1;
          let transferIndexB = -1;

          for (let index = boardIndexA + 1; index < stopsA.length; index += 1) {
            const candidateIndexB = findIndex(stopsB, stopsA[index].stop_id);
            if (candidateIndexB === -1) continue;
            if (candidateIndexB >= alightIndexB) continue;
            if (candidateIndexB === 0) continue; // must ride at least one stop

            transferIndexA = index;
            transferIndexB = candidateIndexB;
            break;
          }

          if (transferIndexA === -1 || transferIndexB === -1) continue;

          const legA = buildLeg(routeA, directionA, boardIndexA, transferIndexA);
          const legB = buildLeg(routeB, directionB, transferIndexB, alightIndexB);

          if (legA.alightStop.stop_id !== legB.boardStop.stop_id) continue;

          pushOption([legA, legB]);
        }
      }
    }
  }

  const ranked = [...options.values()]
    .sort((a, b) => {
      if (a.transfers !== b.transfers) return a.transfers - b.transfers;
      if (a.totalStops !== b.totalStops) return a.totalStops - b.totalStops;
      const aRoute = a.legs[0]?.route.short_name ?? "";
      const bRoute = b.legs[0]?.route.short_name ?? "";
      return aRoute.localeCompare(bRoute, "id");
    })
    .slice(0, MAX_OPTIONS);

  return {
    from,
    to,
    options: ranked,
    emptyReason:
      ranked.length === 0
        ? "Tidak ditemukan hubungan langsung maupun satu transit pada data GTFS untuk pasangan halte ini."
        : undefined,
  };
}