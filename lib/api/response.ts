import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { ApiError, toHttpStatus } from "@/lib/api/client";
import { GuardError } from "@/lib/auth/guard";
import { formatZodError } from "@/lib/validators/transjakarta";

interface CacheOptions {
  /** Seconds a CDN may reuse the response. */
  sMaxAge?: number;
  /** Seconds a client/browser may reuse the response. */
  maxAge?: number;
  staleWhileRevalidate?: number;
}

const DEFAULT_CACHE: CacheOptions = {
  sMaxAge: 60 * 30,
  maxAge: 60,
  staleWhileRevalidate: 60 * 10,
};

/** Success envelope matching the upstream API shape. */
export function jsonOk<T>(
  data: T,
  meta?: object,
  cache: CacheOptions = DEFAULT_CACHE,
) {
  const body = {
    success: true as const,
    data,
    ...(meta ? { meta } : {}),
  };

  return NextResponse.json(body, {
    headers: {
      "Cache-Control": `public, max-age=${cache.maxAge ?? 0}, s-maxage=${
        cache.sMaxAge ?? 0
      }, stale-while-revalidate=${cache.staleWhileRevalidate ?? 0}`,
    },
  });
}

/** Success envelope that must never be cached (session-scoped data). */
export function jsonPrivate<T>(data: T, meta?: object) {
  return NextResponse.json(
    { success: true as const, data, ...(meta ? { meta } : {}) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

/** Error envelope; maps Zod and upstream failures to the right status code. */
export function jsonError(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        success: false as const,
        error: {
          code: "VALIDATION_ERROR",
          message: "Parameter permintaan tidak valid.",
          details: formatZodError(error),
        },
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (error instanceof ApiError) {
    return NextResponse.json(
      { success: false as const, error: error.toJSON() },
      {
        status: toHttpStatus(error),
        headers: {
          "Cache-Control":
            error.status === 429 ? "no-store" : "public, max-age=0, s-maxage=30",
        },
      },
    );
  }

  if (error instanceof GuardError) {
    return NextResponse.json(
      {
        success: false as const,
        error: { code: error.code, message: error.message, status: error.status },
      },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return NextResponse.json(
        {
          success: false as const,
          error: {
            code: "DUPLICATE",
            message: "Data dengan nilai unik tersebut sudah ada.",
            status: 409,
            details: error.meta,
          },
        },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (error.code === "P2025") {
      return NextResponse.json(
        {
          success: false as const,
          error: { code: "NOT_FOUND", message: "Data tidak ditemukan.", status: 404 },
        },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  if (error instanceof Prisma.PrismaClientInitializationError) {
    return NextResponse.json(
      {
        success: false as const,
        error: {
          code: "DATABASE_UNAVAILABLE",
          message:
            "Database operasional belum tersedia. Jalankan PostgreSQL dan `npx prisma migrate dev`.",
          status: 503,
        },
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const message =
    error instanceof Error ? error.message : "Terjadi kesalahan yang tidak diketahui.";

  return NextResponse.json(
    {
      success: false as const,
      error: { code: "INTERNAL_ERROR", message, status: 500 },
    },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

/** Read a single required query parameter, trimmed. */
export function readParam(
  searchParams: URLSearchParams,
  key: string,
): string | null {
  const value = searchParams.get(key);
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

/** Standard error codes the client UI reacts to. */
export const ERROR_CODES = {
  missingKey: "MISSING_API_KEY",
  unauthorized: "UNAUTHORIZED",
  rateLimited: "RATE_LIMITED",
  notFound: "NOT_FOUND",
  paginationLimit: "PAGINATION_LIMIT",
  invalidResponse: "INVALID_RESPONSE",
} as const;

/** Attribution values are served from the upstream envelope unchanged. */
export { formatZodError };