import type { ApiErrorPayload } from "@/lib/api/client";

/** Envelope returned by our own /api/transjakarta/* routes. */
export interface ClientEnvelope<T, M = Record<string, unknown>> {
  success: true;
  data: T;
  meta?: M;
}

export interface ClientErrorEnvelope {
  success: false;
  error: ApiErrorPayload;
}

export class ClientApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code = "CLIENT_ERROR", status = 500) {
    super(message);
    this.name = "ClientApiError";
    this.code = code;
    this.status = status;
  }
}

/**
 * Fetch JSON from our own API routes and unwrap the envelope. Throws
 * `ClientApiError` for both transport and application level failures so
 * TanStack Query can retry / surface a single error type.
 */
export async function fetchJson<T, M = Record<string, unknown>>(
  url: string,
  init?: RequestInit,
): Promise<ClientEnvelope<T, M>> {
  let response: Response;

  try {
    response = await fetch(url, {
      ...init,
      headers: {
        accept: "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new ClientApiError(
      "Tidak dapat terhubung ke server. Periksa koneksi Anda.",
      "NETWORK_ERROR",
      503,
    );
  }

  const body = (await response.json().catch(() => null)) as
    | ClientEnvelope<T, M>
    | ClientErrorEnvelope
    | null;

  if (!response.ok || !body || body.success === false) {
    const payload = body && body.success === false ? body.error : null;
    throw new ClientApiError(
      payload?.message ?? "Terjadi kesalahan saat memuat data.",
      payload?.code ?? "REQUEST_FAILED",
      payload?.status ?? response.status,
    );
  }

  return body;
}

/** Build a query string, dropping empty values. */
export function buildQuery(
  params: Record<string, string | number | boolean | undefined | null>,
): string {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }

  const query = search.toString();
  return query ? `?${query}` : "";
}

/** Should TanStack Query retry this failure? 4xx answers are not transient. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ClientApiError) {
    if (error.status >= 400 && error.status < 500) return false;
    if (error.code === "MISSING_API_KEY") return false;
  }
  return failureCount < 2;
}