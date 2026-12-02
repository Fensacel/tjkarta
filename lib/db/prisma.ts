import { PrismaClient } from "@prisma/client";

/**
 * Single Prisma client per process (Next.js dev reloads create many modules).
 *
 * The fleet database is intentionally separate from the TransJakarta GTFS data
 * source; nothing in this client ever talks to API Indonesia.
 */
const globalForPrisma = globalThis as unknown as { tjPrisma?: PrismaClient };

export const prisma =
  globalForPrisma.tjPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.tjPrisma = prisma;
}

/** True when a fleet-operations database URL is configured. */
export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}