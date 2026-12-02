import type {
  BusStatus,
  BusType,
  EnergyLogKind,
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
  MaintenanceCategory,
  MaintenanceKind,
  MaintenanceStatus,
  RoleName,
  VehicleCondition,
} from "@/types/ops";

/** Badge variants available in `components/ui/badge`. */
export type Tone = "default" | "secondary" | "outline" | "muted" | "accent" | "success" | "warning";

export const BUS_STATUS_LABELS: Record<BusStatus, string> = {
  IN_SERVICE: "Beroperasi",
  RESTING: "Istirahat",
  REFUELING: "Isi bahan bakar",
  CHARGING: "Pengisian daya",
  MAINTENANCE: "Perawatan",
  BREAKDOWN: "Rusak",
  INCIDENT: "Terdampak insiden",
  OUT_OF_SERVICE: "Tidak beroperasi",
};

export const BUS_STATUS_TONES: Record<BusStatus, Tone> = {
  IN_SERVICE: "success",
  RESTING: "muted",
  REFUELING: "warning",
  CHARGING: "warning",
  MAINTENANCE: "secondary",
  BREAKDOWN: "default",
  INCIDENT: "default",
  OUT_OF_SERVICE: "outline",
};

export const BUS_STATUS_ORDER: BusStatus[] = [
  "IN_SERVICE",
  "RESTING",
  "REFUELING",
  "CHARGING",
  "MAINTENANCE",
  "BREAKDOWN",
  "INCIDENT",
  "OUT_OF_SERVICE",
];

export const BUS_TYPE_LABELS: Record<BusType, string> = {
  DIESEL: "Diesel",
  ELECTRIC: "Listrik",
  HYBRID: "Hibrida",
};

export const INCIDENT_CATEGORY_LABELS: Record<IncidentCategory, string> = {
  TRAFFIC_ACCIDENT: "Kecelakaan lalu lintas",
  ROAD_CLOSURE: "Penutupan jalan",
  HEAVY_TRAFFIC: "Kemacetan berat",
  FLOOD: "Banjir",
  VEHICLE_BREAKDOWN: "Kerusakan kendaraan",
  ROAD_CONSTRUCTION: "Pekerjaan jalan",
  FALLEN_TREE: "Pohon tumbang",
  BUS_STOP_DISRUPTION: "Gangguan halte",
  OTHER: "Lainnya",
};

/** Passenger-facing warning sentence per incident category. */
export const INCIDENT_WARNINGS: Record<IncidentCategory, string> = {
  TRAFFIC_ACCIDENT:
    "Terdapat kecelakaan lalu lintas di sekitar koridor ini. Perjalanan berpotensi mengalami keterlambatan.",
  ROAD_CLOSURE:
    "Terdapat penutupan jalan di sekitar koridor ini. Sebagian layanan dapat dialihkan atau diperpendek.",
  HEAVY_TRAFFIC:
    "Terjadi kemacetan berat di sekitar koridor ini. Waktu tempuh diperkirakan lebih lama.",
  FLOOD:
    "Terdapat genangan atau banjir di sekitar koridor ini. Perjalanan berpotensi mengalami keterlambatan.",
  VEHICLE_BREAKDOWN:
    "Terdapat gangguan operasional kendaraan pada koridor ini. Sebagian perjalanan dapat dibatalkan.",
  ROAD_CONSTRUCTION:
    "Sedang berlangsung pekerjaan jalan di sekitar koridor ini. Perjalanan berpotensi mengalami keterlambatan.",
  FALLEN_TREE:
    "Terdapat pohon tumbang di sekitar koridor ini. Sebagian layanan dapat dialihkan.",
  BUS_STOP_DISRUPTION:
    "Terdapat gangguan pada halte di koridor ini. Beberapa perhentian mungkin tidak dilayani sementara.",
  OTHER:
    "Terdapat gangguan layanan pada koridor ini. Perjalanan berpotensi mengalami keterlambatan.",
};

export const INCIDENT_SEVERITY_LABELS: Record<IncidentSeverity, string> = {
  LOW: "Rendah",
  MEDIUM: "Sedang",
  HIGH: "Tinggi",
  CRITICAL: "Kritis",
};

export const INCIDENT_SEVERITY_TONES: Record<IncidentSeverity, Tone> = {
  LOW: "muted",
  MEDIUM: "warning",
  HIGH: "default",
  CRITICAL: "default",
};

export const INCIDENT_STATUS_LABELS: Record<IncidentStatus, string> = {
  REPORTED: "Dilaporkan",
  UNDER_REVIEW: "Ditinjau",
  VERIFIED: "Terverifikasi",
  IN_PROGRESS: "Ditangani",
  RESOLVED: "Selesai",
  REJECTED: "Ditolak",
};

export const INCIDENT_STATUS_TONES: Record<IncidentStatus, Tone> = {
  REPORTED: "warning",
  UNDER_REVIEW: "accent",
  VERIFIED: "success",
  IN_PROGRESS: "accent",
  RESOLVED: "muted",
  REJECTED: "outline",
};

export const VEHICLE_CONDITION_LABELS: Record<VehicleCondition, string> = {
  GOOD: "Baik",
  MINOR_ISSUE: "Masalah ringan",
  MAJOR_ISSUE: "Masalah berat",
  UNSAFE: "Tidak aman dioperasikan",
};

export const MAINTENANCE_KIND_LABELS: Record<MaintenanceKind, string> = {
  SCHEDULED: "Terjadwal",
  UNSCHEDULED: "Perbaikan tidak terjadwal",
};

export const MAINTENANCE_CATEGORY_LABELS: Record<MaintenanceCategory, string> = {
  ROUTINE_SERVICE: "Servis rutin",
  ENGINE: "Mesin",
  BRAKES: "Rem",
  TIRES: "Ban",
  ELECTRICAL: "Kelistrikan",
  BODY_INTERIOR: "Bodi & interior",
  AIR_CONDITIONING: "Pendingin udara",
  CLEANING: "Pencucian",
  OTHER: "Lainnya",
};

export const MAINTENANCE_STATUS_LABELS: Record<MaintenanceStatus, string> = {
  PLANNED: "Direncanakan",
  IN_PROGRESS: "Dikerjakan",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export const ENERGY_KIND_LABELS: Record<EnergyLogKind, string> = {
  REFUELING: "Isi bahan bakar",
  CHARGING: "Pengisian daya",
};

export const ROLE_LABELS: Record<RoleName, string> = {
  PASSENGER: "Penumpang",
  DRIVER: "Pengemudi",
  ADMIN: "Administrator",
};

/** Statuses a driver may report from the mobile portal. */
export const DRIVER_REPORTABLE_STATUSES: BusStatus[] = [
  "IN_SERVICE",
  "RESTING",
  "REFUELING",
  "CHARGING",
  "BREAKDOWN",
  "OUT_OF_SERVICE",
];