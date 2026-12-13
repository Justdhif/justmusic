import { z } from 'zod';

export const createPlaylistSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(500).optional(),
  coverUrl: z.string().url().nullable().optional(),
});

export const updatePlaylistSchema = createPlaylistSchema.partial();

export const setPlaylistPinSchema = z.object({
  pinned: z.boolean(),
});

export const playlistCoverUploadUrlSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  fileSize: z.number().int().positive().max(5 * 1024 * 1024),
});

export const deletePlaylistCoverSchema = z.object({
  imageUrl: z.string().url(),
});

export const importPlaylistSchema = z.object({
  url: z.string().trim().url().max(2048),
});

export const importedPlaylistTrackSchema = z.object({
  title: z.string().min(1).max(500),
  artist: z.string().min(1).max(500),
  durationSec: z.number().nonnegative().optional(),
  artworkUrl: z.string().url().optional(),
  provider: z.literal('ytmusic'),
  externalId: z.string().min(1).max(200),
});

export type ImportedPlaylistTrack = z.infer<typeof importedPlaylistTrackSchema>;

export const saveImportedPlaylistSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional(),
  coverUrl: z
    .string()
    .url()
    .refine((url) => new URL(url).protocol === 'https:')
    .nullable()
    .optional(),
  tracks: z.array(importedPlaylistTrackSchema).min(1).max(250),
});

export const addPlaylistTrackSchema = z.object({
  trackId: z.string().min(1),
  title: z.string().min(1),
  artist: z.string().min(1),
  durationSec: z.number().nonnegative().optional(),
  artworkUrl: z.string().url().optional(),
  provider: z.enum(['ytmusic', 'jamendo', 'scrapr']),
  externalId: z.string().min(1),
});
