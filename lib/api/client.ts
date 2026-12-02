/**
 * Server-side HTTP client for API Indonesia.
 *
 * Only ever imported from server contexts (route handlers, server components),
 * so the `x-api-key` header never reaches the browser bundle.
 */

export const API_BASE_URL =
  process.env.API_INDONESIA_BASE_URL?.replace(/\/$/, "") ??
  "https://use.apiindonesia.id";

/** Error shape surfaced to our own API routes and rendered by the UI. */
export interface ApiErrorPayload {
  code: string;
  message: string;
  status: number;
  details?: unknown;
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;

  constructor({ code, message, status, details }: ApiErrorPayload) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }

  toJSON(): ApiErrorPayload {
    return {
      code: this.code,
      message: this.message,
      status: this.status,
      details: this.details,
    };
  }
}

/** True when no API key has been configured for this deployment. */
export function isApiKeyConfigured(): boolean {
  const key = process.env.API_INDONESIA_KEY;
  return Boolean(key && key.trim() && key !== "your_api_key_here");
}

export interface ApiRequestOptions {
  /** Query string values; `undefined`/`null`/`""` entries are dropped. */
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Next.js cache revalidation window in seconds. */
  revalidate?: number;
  /** Abort signal forwarded from the incoming request. */
  signal?: AbortSignal;
  /** Cache tag for on-demand revalidation. */
  tag?: string;
}

const DEFAULT_REVALIDATE = 60 * 30; // GTFS data is static; 30 minutes is plenty.

function buildUrl(path: string, query?: ApiRequestOptions["query"]): string {
  const url = new URL(`${API_BASE_URL}${path}`);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, String(value));
    }
  }

  return url.toString();
}

/**
 * Perform a GET request against API Indonesia and return the parsed envelope.
 *
 * Paging past the API offset ceiling answers `400 PAGINATION_LIMIT`; that is
 * converted into an `ApiError` with `code: "PAGINATION_LIMIT"` so callers can
 * render a dedicated empty state.
 */
export async function apiFetch<T = unknown>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  if (!isApiKeyConfigured()) {
    throw new ApiError({
      code: "MISSING_API_KEY",
      status: 500,
      message:
        "API_INDONESIA_KEY belum dikonfigurasi. Tambahkan kunci API Indonesia ke environment variable untuk memuat data TransJakarta.",
    });
  }

  const url = buildUrl(path, options.query);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        "x-api-key": process.env.API_INDONESIA_KEY as string,
        accept: "application/json",
      },
      signal: options.signal,
      next: {
        revalidate: options.revalidate ?? DEFAULT_REVALIDATE,
        ...(options.tag ? { tags: [options.tag] } : {}),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new ApiError({
      code: "NETWORK_ERROR",
      status: 503,
      message: "Tidak dapat menghubungi API Indonesia. Periksa koneksi jaringan.",
      details: error instanceof Error ? error.message : String(error),
    });
  }

  if (response.status === 204) {
    return { success: true, data: null, meta: {} } as T;
  }

  const text = await response.text();
  let body: unknown = null;

  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    throw mapErrorResponse(response.status, body);
  }

  return body as T;
}

function mapErrorResponse(status: number, body: unknown): ApiError {
  const envelope = body as
    | { error?: { code?: string; message?: string; details?: unknown } }
    | null;

  const upstreamCode = envelope?.error?.code;
  const upstreamMessage = envelope?.error?.message;

  if (status === 401 || status === 403) {
    return new ApiError({
      code: "UNAUTHORIZED",
      status,
      message:
        "Kunci API Indonesia ditolak. Periksa kembali nilai API_INDONESIA_KEY.",
      details: body,
    });
  }

  if (status === 402) {
    return new ApiError({
      code: "INSUFFICIENT_CREDITS",
      status,
      message: "Kuota kredit API Indonesia habis. Tambahkan kredit untuk melanjutkan.",
      details: body,
    });
  }

  if (status === 429) {
    return new ApiError({
      code: "RATE_LIMITED",
      status,
      message: "Permintaan dibatasi oleh API Indonesia. Coba lagi beberapa saat lagi.",
      details: body,
    });
  }

  if (status === 404) {
    return new ApiError({
      code: upstreamCode ?? "NOT_FOUND",
      status,
      message: upstreamMessage ?? "Data tidak ditemukan.",
      details: body,
    });
  }

  if (status === 400) {
    return new ApiError({
      code: upstreamCode ?? "VALIDATION_ERROR",
      status,
      message: upstreamMessage ?? "Parameter permintaan tidak valid.",
      details: body,
    });
  }

  return new ApiError({
    code: upstreamCode ?? "UPSTREAM_ERROR",
    status,
    message: upstreamMessage ?? `API Indonesia mengembalikan status ${status}.`,
    details: body,
  });
}

/** Extract the HTTP status to answer our own callers with. */
export function toHttpStatus(error: unknown): number {
  if (error instanceof ApiError) {
    if (error.code === "MISSING_API_KEY") return 500;
    return error.status >= 400 && error.status < 600 ? error.status : 500;
  }
  return 500;
}

/** Normalise any thrown value into a serialisable error payload. */
export function toErrorPayload(error: unknown): ApiErrorPayload {
  if (error instanceof ApiError) return error.toJSON();

  return {
    code: "INTERNAL_ERROR",
    status: 500,
    message:
      error instanceof Error ? error.message : "Terjadi kesalahan yang tidak diketahui.",
  };
}

/**
 * Deduplicate in-flight requests for the same key within a single server
 * process. Next.js already dedupes identical `fetch` calls during a render
 * pass; this map additionally covers concurrent route handlers.
 */
const inflight = new Map<string, Promise<unknown>>();

export function dedupe<T>(key: string, factory: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key);
  if (existing) return existing as Promise<T>;

  const promise = factory().finally(() => {
    inflight.delete(key);
  });

  inflight.set(key, promise);
  return promise;
}
