import { z } from 'zod';

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

const avatarContentTypeSchema = z.enum([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const avatarUploadUrlSchema = z.object({
  contentType: avatarContentTypeSchema,
  fileSize: z.number().int().positive().max(MAX_AVATAR_BYTES),
});

export const initialsAvatarSchema = z.object({
  name: z.string().trim().min(1).max(100),
});

export const googleAvatarSchema = z.object({
  imageUrl: z.string().url(),
});

export type AvatarContentType = z.infer<typeof avatarContentTypeSchema>;
export type AvatarUploadUrlInput = z.infer<typeof avatarUploadUrlSchema>;
