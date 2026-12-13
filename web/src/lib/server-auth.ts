import { createNeonAuth } from "@neondatabase/auth/next/server";

export function getServerAuth() {
  const baseUrl = process.env.NEON_AUTH_BASE_URL?.trim();
  const secret = process.env.NEON_AUTH_COOKIE_SECRET?.trim();
  if (!baseUrl || !secret || secret.length < 32) return null;

  return createNeonAuth({
    baseUrl,
    cookies: { secret },
  });
}
