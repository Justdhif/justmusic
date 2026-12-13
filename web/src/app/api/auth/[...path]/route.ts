import { NextResponse } from "next/server";
import { getServerAuth } from "@/lib/server-auth";

type RouteContext = { params: Promise<{ path: string[] }> };
const EMAIL_PASSWORD_ENDPOINTS = new Set(["sign-in/email", "sign-up/email"]);

function getHandler() {
  return getServerAuth()?.handler() ?? null;
}

async function handle(
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH",
  request: Request,
  context: RouteContext,
) {
  const { path } = await context.params;
  if (method === "POST" && EMAIL_PASSWORD_ENDPOINTS.has(path.join("/"))) {
    return NextResponse.json(
      { error: "Email and password authentication is disabled" },
      { status: 404 },
    );
  }

  const handler = getHandler();
  if (!handler) {
    return NextResponse.json(
      { error: "Neon Auth is not configured (set NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET)" },
      { status: 503 },
    );
  }
  return handler[method](request, context);
}

export const GET = (req: Request, ctx: RouteContext) => handle("GET", req, ctx);
export const POST = (req: Request, ctx: RouteContext) => handle("POST", req, ctx);
export const PUT = (req: Request, ctx: RouteContext) => handle("PUT", req, ctx);
export const DELETE = (req: Request, ctx: RouteContext) => handle("DELETE", req, ctx);
export const PATCH = (req: Request, ctx: RouteContext) => handle("PATCH", req, ctx);
