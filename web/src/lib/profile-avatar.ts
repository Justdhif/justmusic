import { authClient, apiUrl, getAuthHeaders } from "./auth-client";
import { z } from "zod";

export const MAX_AVATAR_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface AvatarApiResponse {
  uploadUrl?: string;
  imageUrl?: string;
  message?: string | string[];
}

const avatarApiResponseSchema = z.object({
  uploadUrl: z.string().optional(),
  imageUrl: z.string().optional(),
  message: z.union([z.string(), z.array(z.string())]).optional(),
});

export function getUserInitials(name: string | null | undefined): string {
  return (
    Array.from(name?.trim() ?? "")
      .slice(0, 2)
      .join("")
      .toLocaleUpperCase() || "U"
  );
}

export function isGoogleAvatarUrl(imageUrl: string): boolean {
  try {
    const url = new URL(imageUrl);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      (url.hostname === "googleusercontent.com" ||
        url.hostname.endsWith(".googleusercontent.com"))
    );
  } catch {
    return false;
  }
}

export async function createInitialsAvatar(name: string): Promise<string> {
  const response = await postAvatarRequest("initials", { name });
  return requireImageUrl(response);
}

export async function storeGoogleAvatar(imageUrl: string): Promise<string> {
  const response = await postAvatarRequest("google", { imageUrl });
  return requireImageUrl(response);
}

export async function uploadAvatarFile(file: File): Promise<string> {
  if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
    throw new Error("Choose a PNG, JPEG, or WEBP image");
  }
  if (file.size === 0 || file.size > MAX_AVATAR_FILE_SIZE) {
    throw new Error("Avatar image must be 5 MB or smaller");
  }

  const response = await postAvatarRequest("upload-url", {
    contentType: file.type,
    fileSize: file.size,
  });
  if (!response.uploadUrl) {
    throw new Error("Avatar upload URL was not returned");
  }
  const imageUrl = requireImageUrl(response);

  const uploadResponse = await fetch(response.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!uploadResponse.ok) {
    throw new Error("Could not upload avatar to Neon Object Storage");
  }
  return imageUrl;
}

export async function updateUserAvatar(imageUrl: string): Promise<void> {
  const { error } = await authClient.updateUser({ image: imageUrl });
  if (error) {
    throw new Error(error.message ?? "Could not update profile avatar");
  }
}

async function postAvatarRequest(
  action: "initials" | "google" | "upload-url",
  body: Record<string, string | number>,
): Promise<AvatarApiResponse> {
  const headers = await getAuthHeaders();
  if (!headers.Authorization) {
    throw new Error("Sign in before updating your profile photo");
  }

  const response = await fetch(`${apiUrl}/profile/avatar/${action}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });
  const parsed = avatarApiResponseSchema.safeParse(
    await response.json().catch(() => null),
  );
  if (!parsed.success) {
    throw new Error("Avatar service returned an invalid response");
  }
  const result = parsed.data;

  if (!response.ok) {
    const message = Array.isArray(result.message)
      ? result.message.join(", ")
      : result.message;
    throw new Error(message ?? "Avatar request failed");
  }
  return result;
}

function requireImageUrl(response: AvatarApiResponse): string {
  if (!response.imageUrl) {
    throw new Error("Avatar image URL was not returned");
  }
  return response.imageUrl;
}
