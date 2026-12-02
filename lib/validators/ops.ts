import { z } from "zod";

/* ------------------------------ primitives ------------------------------ */

export const busStatusEnum = z.enum([
  "IN_SERVICE",
  "RESTING",
  "REFUELING",
  "CHARGING",
  "MAINTENANCE",
  "BREAKDOWN",
  "INCIDENT",
  "OUT_OF_SERVICE",
]);

export const busTypeEnum = z.enum(["DIESEL", "ELECTRIC", "HYBRID"]);

export const incidentCategoryEnum = z.enum([
  "TRAFFIC_ACCIDENT",
  "ROAD_CLOSURE",
  "HEAVY_TRAFFIC",
  "FLOOD",
  "VEHICLE_BREAKDOWN",
  "ROAD_CONSTRUCTION",
  "FALLEN_TREE",
  "BUS_STOP_DISRUPTION",
  "OTHER",
]);

export const incidentSeverityEnum = z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]);

export const incidentStatusEnum = z.enum([
  "REPORTED",
  "UNDER_REVIEW",
  "VERIFIED",
  "IN_PROGRESS",
  "RESOLVED",
  "REJECTED",
]);

export const vehicleConditionEnum = z.enum(["GOOD", "MINOR_ISSUE", "MAJOR_ISSUE", "UNSAFE"]);

export const maintenanceKindEnum = z.enum(["SCHEDULED", "UNSCHEDULED"]);

export const maintenanceCategoryEnum = z.enum([
  "ROUTINE_SERVICE",
  "ENGINE",
  "BRAKES",
  "TIRES",
  "ELECTRICAL",
  "BODY_INTERIOR",
  "AIR_CONDITIONING",
  "CLEANING",
  "OTHER",
]);

export const maintenanceStatusEnum = z.enum([
  "PLANNED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
]);

const latitude = z.number().min(-90).max(90);
const longitude = z.number().min(-180).max(180);

const isoDateTime = z
  .string()
  .datetime({ offset: true })
  .or(z.string().datetime({ local: true }))
  .transform((value) => new Date(value));

const optionalIsoDateTime = isoDateTime.optional().nullable();

const photoUrls = z
  .array(
    z
      .string()
      .max(300)
      .regex(/^\/uploads\/[\w.-]+$/, "Path unggahan tidak valid."),
  )
  .max(4)
  .default([]);

/* -------------------------------- auth --------------------------------- */

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(8, "Kata sandi minimal 8 karakter.").max(200),
});

/* ------------------------------ driver ops ----------------------------- */

export const shiftActionSchema = z.object({
  action: z.enum(["start", "end"]),
  note: z.string().trim().max(500).optional(),
  latitude: latitude.optional(),
  longitude: longitude.optional(),
});

export const busStatusUpdateSchema = z
  .object({
    status: busStatusEnum,
    note: z.string().trim().max(1000).optional(),
    latitude: latitude.optional(),
    longitude: longitude.optional(),
    facilityName: z.string().trim().max(160).optional(),
    startedAt: optionalIsoDateTime,
    estimatedCompletionAt: optionalIsoDateTime,
    photoUrls,
    publicVisible: z.boolean().default(true),
  })
  .superRefine((value, ctx) => {
    if (value.status === "BREAKDOWN" && !value.note) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["note"],
        message: "Deskripsi kerusakan wajib diisi untuk status BREAKDOWN.",
      });
    }

    if (value.status === "REFUELING" || value.status === "CHARGING") {
      if (!value.facilityName) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["facilityName"],
          message: "Lokasi fasilitas pengisian wajib diisi.",
        });
      }
      if (!value.startedAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["startedAt"],
          message: "Waktu mulai wajib diisi.",
        });
      }
    }
  });

export const locationPingSchema = z.object({
  latitude,
  longitude,
});

export const conditionReportSchema = z.object({
  condition: vehicleConditionEnum,
  notes: z.string().trim().max(1000).optional(),
  photoUrls,
});

/* ------------------------------ incidents ------------------------------ */

export const incidentCreateSchema = z.object({
  category: incidentCategoryEnum,
  description: z.string().trim().min(10, "Deskripsi minimal 10 karakter.").max(2000),
  severity: incidentSeverityEnum,
  occurredAt: isoDateTime,
  latitude: latitude.optional(),
  longitude: longitude.optional(),
  routeId: z.string().trim().min(1).optional(),
  photoUrls,
  estimatedDurationMinutes: z.number().int().min(1).max(60 * 24 * 7).optional(),
});

export const incidentAdminUpdateSchema = z.object({
  action: z.enum([
    "VERIFY",
    "REJECT",
    "SET_STATUS",
    "SET_SEVERITY",
    "ASSIGN",
    "NOTE",
    "RESOLVE",
  ]),
  status: incidentStatusEnum.optional(),
  severity: incidentSeverityEnum.optional(),
  supervisorId: z.string().trim().min(1).optional().nullable(),
  note: z.string().trim().max(2000).optional(),
  internal: z.boolean().default(true),
  estimatedDurationMinutes: z.number().int().min(1).max(60 * 24 * 7).optional().nullable(),
  resolutionNote: z.string().trim().max(2000).optional(),
  publicVisible: z.boolean().optional(),
  affectedBusIds: z.array(z.string().trim().min(1)).max(20).optional(),
  affectedRouteIds: z.array(z.string().trim().min(1)).max(20).optional(),
});
/* --------------------------- admin: drivers ---------------------------- */

export const driverCreateSchema = z.object({
  email: z.string().trim().email(),
  name: z.string().trim().min(2).max(120),
  password: z.string().min(8, "Kata sandi minimal 8 karakter.").max(200),
  licenseNumber: z.string().trim().min(3).max(40),
  phone: z.string().trim().max(30).optional(),
  busId: z.string().trim().min(1).optional().nullable(),
  routeId: z.string().trim().min(1).optional().nullable(),
});

export const driverUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().max(30).optional().nullable(),
  licenseNumber: z.string().trim().min(3).max(40).optional(),
  active: z.boolean().optional(),
  busId: z.string().trim().min(1).optional().nullable(),
  routeId: z.string().trim().min(1).optional().nullable(),
  password: z.string().min(8).max(200).optional(),
});

/* ----------------------------- admin: buses ---------------------------- */

export const busCreateSchema = z.object({
  fleetNumber: z.string().trim().min(2).max(40),
  plateNumber: z.string().trim().min(3).max(20),
  busType: busTypeEnum,
  capacity: z.number().int().min(1).max(300).optional().nullable(),
  routeId: z.string().trim().min(1).optional().nullable(),
  isPublicStatus: z.boolean().default(true),
});

export const busUpdateSchema = z.object({
  fleetNumber: z.string().trim().min(2).max(40).optional(),
  plateNumber: z.string().trim().min(3).max(20).optional(),
  busType: busTypeEnum.optional(),
  capacity: z.number().int().min(1).max(300).optional().nullable(),
  active: z.boolean().optional(),
  isPublicStatus: z.boolean().optional(),
  routeId: z.string().trim().min(1).optional().nullable(),
  status: busStatusEnum.optional(),
  statusNote: z.string().trim().max(1000).optional().nullable(),
});

/* -------------------------- admin: maintenance ------------------------- */

export const maintenanceCreateSchema = z.object({
  busId: z.string().trim().min(1),
  kind: maintenanceKindEnum,
  category: maintenanceCategoryEnum,
  status: maintenanceStatusEnum.default("PLANNED"),
  condition: vehicleConditionEnum.optional().nullable(),
  scheduledFor: optionalIsoDateTime,
  startedAt: optionalIsoDateTime,
  completedAt: optionalIsoDateTime,
  odometerKm: z.number().int().min(0).max(5_000_000).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const maintenanceUpdateSchema = z.object({
  id: z.string().trim().min(1),
  kind: maintenanceKindEnum.optional(),
  category: maintenanceCategoryEnum.optional(),
  status: maintenanceStatusEnum.optional(),
  condition: vehicleConditionEnum.optional().nullable(),
  scheduledFor: optionalIsoDateTime,
  startedAt: optionalIsoDateTime,
  completedAt: optionalIsoDateTime,
  odometerKm: z.number().int().min(0).max(5_000_000).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

/* ------------------------------ list query ----------------------------- */

export const listQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.string().trim().max(40).optional(),
  sort: z.string().trim().max(40).optional(),
  dir: z.enum(["asc", "desc"]).default("asc"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  perPage: z.coerce.number().int().min(5).max(100).default(20),
});

export type ListQuery = z.infer<typeof listQuerySchema>;

/* --------------------------- activity feed ----------------------------- */

/** Source filter of the merged fleet activity feed. */
export const activityQuerySchema = listQuerySchema.extend({
  type: z.enum(["ALL", "STATUS", "INCIDENT", "MAINTENANCE", "ENERGY"]).default("ALL"),
  sort: z.enum(["time", "vehicle", "activity", "status"]).default("time"),
});

export type ActivityListQuery = z.infer<typeof activityQuerySchema>;