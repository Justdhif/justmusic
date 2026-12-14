import { z } from 'zod';

export const providerSchema = z.enum(['ytmusic', 'jamendo', 'scrapr']);
export type MusicProvider = z.infer<typeof providerSchema>;

export const trackSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  artist: z.string(),
  artistId: z.string().optional(),
  album: z.string().optional(),
  albumId: z.string().optional(),
  durationSec: z.number().nonnegative().optional(),
  artworkUrl: z.string().url().optional(),
  provider: providerSchema,
  externalId: z.string(),
  playable: z.boolean().default(false),
  license: z.string().optional(),
  attribution: z.string().optional(),
});

export type TrackSummary = z.infer<typeof trackSummarySchema>;

export interface ArtistSummary {
  id: string;
  name: string;
  artworkUrl?: string;
  provider: MusicProvider;
  externalId: string;
}

export interface AlbumSummary {
  id: string;
  title: string;
  artist: string;
  releaseDate?: string;
  artworkUrl?: string;
  provider: MusicProvider;
  externalId: string;
}

export interface ArtistDetail extends ArtistSummary {
  topTracks: TrackSummary[];
  albums: AlbumSummary[];
}

export interface AlbumDetail extends AlbumSummary {
  tracks: TrackSummary[];
}

export interface PlaybackSource {
  trackId: string;
  provider: MusicProvider;
  mode?: 'audio' | 'youtube_iframe';
  playable: boolean;
  streamUrl?: string;
  videoId?: string;
  license?: string;
  attribution?: string;
  reason?: string;
}

export interface LyricsLine {
  text: string;
  startTimeMs?: number;
  endTimeMs?: number;
}

export interface LyricsResponse {
  trackId: string;
  available: boolean;
  synced: boolean;
  lines: LyricsLine[];
  source?: string;
  reason?: string;
}

export interface MusicProviderAdapter {
  readonly name: MusicProvider;
  searchTracks(query: string): Promise<TrackSummary[]>;
}
