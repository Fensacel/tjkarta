/**
 * Stateless session tokens (HMAC-SHA256, JWT-like but minimal).
 *
 * Uses the Web Crypto API only, so the same helpers run in Node route handlers
 * and in the Edge middleware.
 */
export const SESSION_COOKIE = "tj_ops_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12;

export type SessionRole = "PASSENGER" | "DRIVER" | "ADMIN";

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: SessionRole;
  driverId?: string | null;
  busId?: string | null;
  iat: number;
  exp: number;
}

const encoder = new TextEncoder();

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, "="));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function secretKey(): Promise<CryptoKey> {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET belum dikonfigurasi untuk produksi.");
    }
    return crypto.subtle.importKey(
      "raw",
      encoder.encode("tj-ops-development-secret"),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"],
    );
  }

  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

/** Sign a session payload into a compact `payload.signature` token. */
export async function signSession(
  payload: Omit<SessionPayload, "iat" | "exp">,
  ttlSeconds = SESSION_TTL_SECONDS,
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const body: SessionPayload = { ...payload, iat: now, exp: now + ttlSeconds };
  const encoded = base64UrlEncode(encoder.encode(JSON.stringify(body)));
  const signature = await crypto.subtle.sign(
    "HMAC",
    await secretKey(),
    encoder.encode(encoded),
  );
  return `${encoded}.${base64UrlEncode(new Uint8Array(signature))}`;
}

/** Verify signature + expiry. Returns `null` for any invalid token. */
export async function verifySession(token: string): Promise<SessionPayload | null> {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;

  try {
    const valid = await crypto.subtle.verify(
      "HMAC",
      await secretKey(),
      base64UrlDecode(signature),
      encoder.encode(encoded),
    );
    if (!valid) return null;

    const payload = JSON.parse(
      new TextDecoder().decode(base64UrlDecode(encoded)),
    ) as SessionPayload;

    if (!payload?.sub || !payload.role) return null;
    if (payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function sessionCookieOptions(maxAge = SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

/** Landing page for each role after login. */
export function homeForRole(role: SessionRole): string {
  if (role === "ADMIN") return "/admin";
  if (role === "DRIVER") return "/driver";
  return "/";
}