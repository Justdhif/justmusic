import { z } from 'zod';

export const trackRefSchema = z.object({
  title: z.string().min(1),
  artist: z.string().optional(),
  durationSec: z.number().nonnegative().optional(),
  artworkUrl: z.string().url().optional(),
  provider: z.enum(['ytmusic', 'jamendo', 'scrapr']),
  externalId: z.string().min(1),
});

export const recordPlaybackSchema = trackRefSchema.extend({
  positionSec: z.number().int().nonnegative().optional(),
});

export const playbackProgressSchema = z.object({
  positionSec: z.number().int().nonnegative(),
});

export type TrackRefInput = z.infer<typeof trackRefSchema>;
export type RecordPlaybackInput = z.infer<typeof recordPlaybackSchema>;
