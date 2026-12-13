import { z } from "zod";
import { apiUrl, getAuthHeaders } from "@/lib/auth-client";

const profileResponseSchema = z.object({
  profile: z
    .object({
      username: z.string(),
      displayName: z.string(),
    })
    .nullable(),
});

const errorResponseSchema = z.object({
  message: z.union([z.string(), z.array(z.string())]).optional(),
});

export interface ProfileSetupInput {
  displayName: string;
  username: string;
}

async function profileRequest(
  method: "GET" | "POST",
  input?: ProfileSetupInput,
) {
  const authHeaders = await getAuthHeaders();
  if (!authHeaders.Authorization) {
    throw new Error("Your Google session expired. Sign in again to continue.");
  }

  const response = await fetch(`${apiUrl}/profile`, {
    method,
    credentials: "include",
    headers: {
      ...authHeaders,
      ...(input ? { "Content-Type": "application/json" } : {}),
    },
    body: input ? JSON.stringify(input) : undefined,
  });
  const body: unknown = await response.json();

  if (!response.ok) {
    const parsedError = errorResponseSchema.safeParse(body);
    const message = parsedError.success ? parsedError.data.message : undefined;
    throw new Error(
      Array.isArray(message)
        ? message.join(", ")
        : message ?? `Profile request failed (${response.status})`,
    );
  }

  const parsed = profileResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error("Profile service returned an invalid response");
  }
  return parsed.data;
}

export function getProfile() {
  return profileRequest("GET");
}

export function completeProfile(input: ProfileSetupInput) {
  return profileRequest("POST", input);
}
