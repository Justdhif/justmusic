import { connection, NextResponse } from "next/server";
import { getServerAuth } from "@/lib/server-auth";

export async function GET() {
  await connection();

  const auth = getServerAuth();
  if (!auth) {
    return NextResponse.json(
      { message: "Neon Auth is not configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { data: sessionData, error: sessionError } = await auth.getSession();
  if (sessionError) {
    const status = sessionError.status === 401 ? 401 : 502;
    return NextResponse.json(
      { message: "Could not verify auth session" },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!sessionData?.user) {
    return NextResponse.json(
      { message: "Authentication required" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { data: tokenData, error: tokenError } = await auth.token();
  if (tokenError) {
    const status = tokenError.status === 401 ? 401 : 502;
    return NextResponse.json(
      { message: "Could not retrieve API token" },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!tokenData?.token) {
    return NextResponse.json(
      { message: "Neon Auth did not return an API token" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { token: tokenData.token },
    { headers: { "Cache-Control": "no-store" } },
  );
}
