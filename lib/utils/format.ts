/**
 * Formatting helpers shared by the UI. All money values are Indonesian Rupiah
 * and all distances use metric units, matching the API payloads.
 */

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat("id-ID");

/** `3500` -> `"Rp3.500"` */
export function formatRupiah(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return rupiahFormatter.format(value);
}

/** `8091` -> `"8.091"` */
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return numberFormatter.format(value);
}

/** Metres to a human readable string: `820` -> `"820 m"`, `2450` -> `"2,5 km"`. */
export function formatDistance(metres: number | null | undefined): string {
  if (metres === null || metres === undefined || Number.isNaN(metres)) return "—";
  if (metres < 1000) return `${Math.round(metres)} m`;
  return `${(metres / 1000).toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} km`;
}

/** Seconds to minutes, rounded down but never below one minute. */
export function secondsToMinutes(seconds: number | null | undefined): number | null {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) return null;
  return Math.max(1, Math.round(seconds / 60));
}

/** `900` -> `"15 menit"`. */
export function formatHeadway(seconds: number | null | undefined): string {
  const minutes = secondsToMinutes(seconds);
  if (minutes === null) return "Tidak tersedia";
  return `${numberFormatter.format(minutes)} menit`;
}

/** `85` -> `"1 jam 25 menit"`. */
export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) return "—";
  const rounded = Math.max(1, Math.round(minutes));
  if (rounded < 60) return `${rounded} menit`;
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return rest === 0 ? `${hours} jam` : `${hours} jam ${rest} menit`;
}

/**
 * GTFS times are `HH:MM:SS` and can exceed 24:00:00 for night services, so we
 * keep the raw string and only trim the seconds.
 */
export function formatGtfsTime(time: string | null | undefined): string {
  if (!time) return "—";
  const parts = time.split(":");
  if (parts.length < 2) return time;
  return `${parts[0].padStart(2, "0")}:${parts[1]}`;
}

/** Transfer window in seconds to a readable window, e.g. `10800` -> `"3 jam"`. */
export function formatTransferWindow(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) {
    return "Tidak ada transfer";
  }
  return formatMinutes(seconds / 60);
}

/** `"2026-05-01"` style relative timestamp for "recently viewed". */
export function formatRelativeTime(epochMs: number): string {
  const diff = Date.now() - epochMs;
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return new Date(epochMs).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Title-case helper that tolerates the mixed casing used by the GTFS feed. */
export function toTitleCase(value: string): string {
  return value
    .toLowerCase()
    .split(" ")
    .map((word) => (word.length > 2 ? word[0].toUpperCase() + word.slice(1) : word))
    .join(" ");
}

const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

const timeFormatter = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

/** ISO string or Date to Indonesian date + time in WIB. */
export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateTimeFormatter.format(date);
}

/** Time only, WIB. */
export function formatClock(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return timeFormatter.format(date);
}

/** "3 menit lalu" style output for ISO timestamps. */
export function formatIsoRelative(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  const ms = date.getTime();
  if (Number.isNaN(ms)) return "—";
  return formatRelativeTime(ms);
}

/** Minutes elapsed between two ISO timestamps (at least one). */
export function minutesBetween(
  from: string | Date | null | undefined,
  to: string | Date | null | undefined,
): number | null {
  if (!from || !to) return null;
  const start = new Date(from).getTime();
  const end = new Date(to).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.max(1, Math.round((end - start) / 60000));
}

/** Format a datetime-local input value into an ISO string. */
export function localInputToIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}
