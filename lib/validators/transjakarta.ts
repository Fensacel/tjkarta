import { z } from "zod";

/**
 * Runtime validators for the TransJakarta GTFS API. Every server-side request
 * is validated with these schemas so that upstream changes surface as clear
 * errors instead of undefined fields leaking into the UI.
 */

export const attributionSchema = z.object({
  source: z.string(),
  license: z.string(),
  license_url: z.string(),
  source_url: z.string(),
  attribution_page: z.string(),
  notice: z.string(),
});

export const paginationMetaSchema = z.object({
  total: z.number(),
  page: z.number(),
  per_page: z.number(),
  total_pages: z.number(),
  attribution: attributionSchema,
});

export const attributionOnlyMetaSchema = z.object({
  attribution: attributionSchema,
});

/** Wrap a data schema in the API envelope. */
export function envelopeSchema<T extends z.ZodTypeAny>(
  data: T,
  meta: z.ZodTypeAny = paginationMetaSchema,
) {
  return z.object({
    success: z.literal(true),
    data,
    meta,
  });
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

export const routeSummarySchema = z.object({
  id: z.string(),
  short_name: z.string(),
  long_name: z.string(),
  description: z.string(),
  route_type: z.number(),
  color: z.string(),
  text_color: z.string(),
  jumlah_halte: z.number(),
});

export const routeStopSchema = z.object({
  stop_id: z.string(),
  name: z.string(),
  lat: z.number(),
  lng: z.number(),
  stop_sequence: z.number(),
});

export const routeDetailSchema = routeSummarySchema
  .partial({ jumlah_halte: true })
  .extend({
    tarif: z.array(
      z.object({
        id: z.string(),
        price: z.number(),
        currency: z.string(),
      }),
    ),
    frekuensi: z.array(
      z.object({
        trip_id: z.string(),
        start_time: z.string(),
        end_time: z.string(),
        headway_secs: z.number(),
      }),
    ),
    halte: z.object({
      ke: z.array(routeStopSchema),
      kembali: z.array(routeStopSchema),
    }),
  });

export const routeListEnvelopeSchema = envelopeSchema(z.array(routeSummarySchema));
export const routeDetailEnvelopeSchema = envelopeSchema(
  routeDetailSchema,
  attributionOnlyMetaSchema,
);

/* ------------------------------------------------------------------ */
/* Stops (halte)                                                       */
/* ------------------------------------------------------------------ */

export const stopSummarySchema = z.object({
  id: z.string(),
  code: z.string().nullable(),
  name: z.string(),
  lat: z.number(),
  lng: z.number(),
  stop_type: z.number(),
});

export const nearbyStopSchema = stopSummarySchema.extend({
  distance_m: z.number(),
});

export const stopDetailSchema = stopSummarySchema.extend({
  rute: z.array(
    z.object({
      route_id: z.string(),
      short_name: z.string(),
      long_name: z.string(),
      direction_id: z.number(),
    }),
  ),
});

export const stopListEnvelopeSchema = envelopeSchema(z.array(stopSummarySchema));
export const nearbyStopEnvelopeSchema = envelopeSchema(
  z.array(nearbyStopSchema),
  attributionOnlyMetaSchema,
);
export const stopDetailEnvelopeSchema = envelopeSchema(
  stopDetailSchema,
  attributionOnlyMetaSchema,
);

/* ------------------------------------------------------------------ */
/* Fares                                                               */
/* ------------------------------------------------------------------ */

export const fareSchema = z.object({
  id: z.string(),
  price: z.number(),
  currency: z.string(),
  payment_method: z.number(),
  transfers: z.number().nullable(),
  transfer_duration: z.number().nullable(),
});

export const fareEnvelopeSchema = envelopeSchema(
  z.array(fareSchema),
  attributionOnlyMetaSchema,
);

/* ------------------------------------------------------------------ */
/* Schedules                                                           */
/* ------------------------------------------------------------------ */

export const scheduleSchema = z.object({
  trip_id: z.string(),
  route_id: z.string(),
  start_time: z.string(),
  end_time: z.string(),
  headway_secs: z.number(),
  exact_times: z.number(),
});

export const scheduleEnvelopeSchema = envelopeSchema(z.array(scheduleSchema));

/* ------------------------------------------------------------------ */
/* Query validators                                                    */
/* ------------------------------------------------------------------ */

const pageSchema = z.coerce.number().int().min(1).default(1);
const perPageSchema = z.coerce.number().int().min(1).max(100).default(20);

export const routeQuerySchema = z.object({
  q: z.string().trim().optional(),
  page: pageSchema,
  per_page: perPageSchema,
});

export const stopQuerySchema = z.object({
  q: z.string().trim().optional(),
  page: pageSchema,
  per_page: perPageSchema,
});

export const nearbyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().int().min(1).max(5000).default(1000),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const scheduleQuerySchema = z.object({
  rute: z.string().trim().min(1).optional(),
  page: pageSchema,
  per_page: perPageSchema,
});

export const idParamSchema = z.string().trim().min(1).max(64);

/** Flatten a ZodError into a compact, log friendly structure. */
export function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
}
