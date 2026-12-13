import { createAuthClient } from "@neondatabase/auth/next";

export const apiUrl =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

export const authClient = createAuthClient();

export async function getAuthHeaders(): Promise<Record<string, string>> {
  const response = await fetch("/api/access-token", { cache: "no-store" });
  if (response.status === 401) {
    throw new Error("Your Google session expired. Sign in again to continue.");
  }
  if (!response.ok) {
    throw new Error(`Could not retrieve API token (${response.status})`);
  }

  const body: unknown = await response.json();
  if (
    body === null ||
    typeof body !== "object" ||
    !("token" in body) ||
    typeof body.token !== "string" ||
    body.token.length === 0
  ) {
    throw new Error("Auth service returned an invalid API token");
  }

  return { Authorization: `Bearer ${body.token}` };
}

