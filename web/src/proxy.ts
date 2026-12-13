import type { NextRequest } from "next/server";
import { getServerAuth } from "@/lib/server-auth";

export async function proxy(request: NextRequest) {
  const auth = getServerAuth();
  if (!auth) {
    throw new Error(
      "Neon Auth is not configured. Set NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET.",
    );
  }

  return auth.middleware({ loginUrl: "/login" })(request);
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
