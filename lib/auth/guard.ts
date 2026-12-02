import { cookies } from "next/headers";
import { prisma } from "@/lib/db/prisma";
import {
  SESSION_COOKIE,
  verifySession,
  type SessionPayload,
  type SessionRole,
} from "@/lib/auth/token";

/** Error carrying the HTTP status the route handler should answer with. */
export class GuardError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "GuardError";
    this.status = status;
    this.code = code;
  }
}

export const unauthorized = (message = "Anda harus masuk untuk melanjutkan.") =>
  new GuardError(401, "UNAUTHORIZED", message);

export const forbidden = (message = "Anda tidak memiliki akses ke aksi ini.") =>
  new GuardError(403, "FORBIDDEN", message);

export const notFound = (message = "Data tidak ditemukan.") =>
  new GuardError(404, "NOT_FOUND", message);

export const badRequest = (message = "Permintaan tidak valid.") =>
  new GuardError(400, "VALIDATION_ERROR", message);

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: SessionRole;
  /** Present when the signed-in user is a driver. */
  driverId: string | null;
  /** Bus the driver is currently assigned to, if any. */
  busId: string | null;
}

/** Decode and validate the session cookie without touching the database. */
export async function getSessionPayload(): Promise<SessionPayload | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token);
}

/**
 * Read the current session and re-hydrate the user from the database so that
 * deactivated accounts and role changes take effect immediately.
 */
export async function getAuthUser(): Promise<AuthUser | null> {
  const payload = await getSessionPayload();
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    include: {
      role: true,
      driver: { select: { id: true, active: true, currentBusId: true } },
    },
  });

  if (!user || !user.active) return null;
  if (user.role.name !== payload.role) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role.name,
    driverId: user.driver?.active ? user.driver.id : null,
    busId: user.driver?.currentBusId ?? null,
  };
}

/** Require a session, optionally restricted to a set of roles. */
export async function requireAuth(roles?: SessionRole[]): Promise<AuthUser> {
  const user = await getAuthUser();
  if (!user) throw unauthorized();

  if (roles && !roles.includes(user.role)) {
    throw forbidden(
      user.role === "PASSENGER"
        ? "Portal ini hanya untuk petugas operasional."
        : "Peran akun Anda tidak diizinkan membuka fungsi ini.",
    );
  }

  return user;
}

/** Drivers must have an active driver profile and an assigned bus. */
export async function requireDriver(): Promise<AuthUser & { driverId: string; busId: string }> {
  const user = await requireAuth(["DRIVER"]);

  if (!user.driverId) {
    throw forbidden("Profil pengemudi belum aktif.");
  }
  if (!user.busId) {
    throw forbidden("Anda belum ditugaskan pada bus mana pun.");
  }

  return { ...user, driverId: user.driverId, busId: user.busId };
}