import { z } from 'zod';

export const trackRefSchema = z.object({
  title: z.string().min(1),
  durationSec: z.number().nonnegative().optional(),
  artworkUrl: z.string().url().optional(),
  provider: z.enum(['ytmusic', 'jamendo', 'scrapr']),
  externalId: z.string().min(1),
});

export type TrackRefInput = z.infer<typeof trackRefSchema>;
