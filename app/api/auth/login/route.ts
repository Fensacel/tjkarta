import type { NextRequest } from "next/server";
import { jsonError, jsonPrivate } from "@/lib/api/response";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { GuardError } from "@/lib/auth/guard";
import { verifyPassword } from "@/lib/auth/password";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth/token";
import { prisma } from "@/lib/db/prisma";
import { recordAudit } from "@/lib/services/ops/audit";
import { loginSchema } from "@/lib/validators/ops";

export const dynamic = "force-dynamic";

/** POST /api/auth/login — email + password, sets an HTTP-only session cookie. */
export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(request, "auth:login", 10, 60_000);

    const payload = loginSchema.parse(await request.json());

    const user = await prisma.user.findUnique({
      where: { email: payload.email.toLowerCase() },
      include: {
        role: true,
        driver: { select: { id: true, active: true, currentBusId: true } },
      },
    });

    const passwordOk = user
      ? await verifyPassword(payload.password, user.passwordHash)
      : false;

    if (!user || !passwordOk) {
      throw new GuardError(401, "INVALID_CREDENTIALS", "Email atau kata sandi salah.");
    }

    if (!user.active) {
      throw new GuardError(
        403,
        "ACCOUNT_INACTIVE",
        "Akun ini dinonaktifkan. Hubungi administrator operasional.",
      );
    }

    const driverId = user.driver?.active ? user.driver.id : null;
    const busId = user.driver?.currentBusId ?? null;

    const token = await signSession({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role.name,
      driverId,
      busId,
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await recordAudit({
      actor: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role.name,
        driverId,
        busId,
      },
      action: "AUTH_LOGIN",
      entityType: "User",
      entityId: user.id,
      request,
    });

    const response = jsonPrivate({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role.name,
        driverId,
        busId,
      },
    });

    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return response;
  } catch (error) {
    return jsonError(error);
  }
}