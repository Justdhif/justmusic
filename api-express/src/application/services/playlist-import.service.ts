import {
  BadGatewayException,
  BadRequestException,
  ServiceUnavailableException,
} from '../../domain/errors.js';
import spotmate from '@coflyn/scrapr/lib/spotify/spotmate/index.js';
import { z } from 'zod';
import type { saveImportedPlaylistSchema } from '../validation/playlists.dto.js';
import { PlaylistsService } from './playlists.service.js';
import { YTMusicProvider } from '../../infrastructure/providers/ytmusic.provider.js';
import type { TrackSummary } from '../../domain/music.types.js';

const MAX_IMPORT_TRACKS = 250;

const spotifyScraprResponseSchema = z.object({
  status: z.boolean(),
  message: z.string().optional(),
  result: z
    .object({
      title: z.string().trim().min(1),
      description: z.string().optional(),
      thumbnail: z.string().optional(),
      tracks: z
        .array(
          z.object({
            title: z.string().trim().min(1),
            artist: z.string().optional(),
            thumbnail: z.string().optional(),
          }),
        )
        .optional(),
    })
    .optional(),
});

type PlaylistSource =
  | { provider: 'ytmusic'; id: string }
  | { provider: 'spotify'; id: string };

interface SpotifyMetadataTrack {
  title: string;
  artist: string;
  artworkUrl?: string;
}

export function parseSpotifyScraprPlaylist(response: unknown) {
  const parsed = spotifyScraprResponseSchema.safeParse(response);
  if (!parsed.success) {
    throw new BadGatewayException('Coflyn Scrapr returned invalid playlist data.');
  }
  if (!parsed.data.status) {
    throw new BadGatewayException(
      `Coflyn Scrapr could not read this Spotify playlist${parsed.data.message ? `: ${parsed.data.message}` : '.'}`,
    );
  }

  const result = parsed.data.result;
  if (!result?.tracks) {
    throw new BadGatewayException(
      'Coflyn Scrapr did not return Spotify playlist tracks.',
    );
  }
  if (result.tracks.length > MAX_IMPORT_TRACKS) {
    throw new BadRequestException(
      `Playlist terlalu besar. Batas impor adalah ${MAX_IMPORT_TRACKS} lagu.`,
    );
  }

  const tracks: SpotifyMetadataTrack[] = result.tracks.map((track) => {
    const artworkUrl = z.string().url().safeParse(track.thumbnail);
    return {
      title: track.title,
      artist: track.artist?.trim() || 'Unknown artist',
      ...(artworkUrl.success ? { artworkUrl: artworkUrl.data } : {}),
    };
  });

  const title = result.title.replace(/\s+\(\d+\s+tracks\)$/i, '').trim();
  const artistPrefix = tracks[0]?.artist
    ? `${tracks[0].artist} - `
    : '';
  const name = artistPrefix && title.toLowerCase().startsWith(artistPrefix.toLowerCase())
    ? title.slice(artistPrefix.length).trim()
    : title;

  const coverUrl = z.string().url().safeParse(result.thumbnail);
  const description = result.description?.trim();
  return {
    name: name || result.title,
    description: description || undefined,
    coverUrl: coverUrl.success ? coverUrl.data : undefined,
    tracks,
  };
}

export function parseSpotifyPlaylistCover(html: string) {
  const imageTag = html
    .match(/<meta\b[^>]*>/gi)
    ?.find((tag) => /\bproperty\s*=\s*["']og:image["']/i.test(tag));
  const imageUrl = imageTag?.match(/\bcontent\s*=\s*["']([^"']+)["']/i)?.[1];
  const parsedUrl = z.string().url().safeParse(imageUrl);
  if (!parsedUrl.success || new URL(parsedUrl.data).protocol !== 'https:') {
    return undefined;
  }
  return parsedUrl.data;
}

function normalizedWords(value: string) {
  return value
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function wordSimilarity(left: string, right: string) {
  const leftWords = new Set(normalizedWords(left));
  const rightWords = new Set(normalizedWords(right));
  if (leftWords.size === 0 || rightWords.size === 0) return 0;
  const sharedWords = [...leftWords].filter((word) => rightWords.has(word)).length;
  return (2 * sharedWords) / (leftWords.size + rightWords.size);
}

export function findMatchingYouTubeTrack(
  source: SpotifyMetadataTrack,
  candidates: TrackSummary[],
) {
  const sourceArtist = source.artist.trim();
  const artistIsUnknown = !sourceArtist || /^unknown artist$/i.test(sourceArtist);

  return (
    candidates
      .map((track) => ({
        track,
        titleSimilarity: wordSimilarity(source.title, track.title),
        artistSimilarity: wordSimilarity(sourceArtist, track.artist),
      }))
      .filter(
        ({ titleSimilarity, artistSimilarity }) =>
          titleSimilarity >= 0.8 &&
          (artistIsUnknown || artistSimilarity >= 0.6),
      )
      .sort(
        (left, right) =>
          right.titleSimilarity + right.artistSimilarity * 0.25 -
          (left.titleSimilarity + left.artistSimilarity * 0.25),
      )[0]?.track ?? null
  );
}

export function parsePlaylistSourceUrl(rawUrl: string): PlaylistSource {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new BadRequestException('Masukkan link playlist yang valid.');
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) {
    throw new BadRequestException('Gunakan link HTTPS playlist yang valid.');
  }

  if (
    url.hostname === 'music.youtube.com' ||
    url.hostname === 'youtube.com' ||
    url.hostname === 'www.youtube.com'
  ) {
    const playlistId = url.searchParams.get('list');
    if (
      url.pathname !== '/playlist' ||
      !playlistId ||
      !/^[A-Za-z0-9_-]{5,200}$/.test(playlistId)
    ) {
      throw new BadRequestException('Link harus menuju playlist YouTube Music.');
    }
    return { provider: 'ytmusic', id: playlistId };
  }

  if (url.hostname === 'open.spotify.com') {
    const segments = url.pathname.split('/').filter(Boolean);
    const playlistIndex = segments.lastIndexOf('playlist');
    const playlistId = segments[playlistIndex + 1];
    if (
      playlistIndex === -1 ||
      !playlistId ||
      !/^[A-Za-z0-9]{10,64}$/.test(playlistId)
    ) {
      throw new BadRequestException('Link harus menuju playlist Spotify.');
    }
    return { provider: 'spotify', id: playlistId };
  }

  throw new BadRequestException(
    'Sumber yang didukung: playlist YouTube Music atau Spotify.',
  );
}

export class PlaylistImportService {
  constructor(
    private readonly ytmusic: YTMusicProvider,
    private readonly playlists: PlaylistsService,
  ) {}

  async previewPlaylist(rawUrl: string) {
    const source = parsePlaylistSourceUrl(rawUrl);
    if (source.provider === 'ytmusic') {
      const imported = await this.getYouTubeMusicPlaylist(source.id);
      if (imported.tracks.length === 0) {
        throw new BadRequestException(
          'Playlist ini tidak memiliki lagu yang bisa diimpor.',
        );
      }
      return imported;
    }

    const imported = await this.getSpotifyPlaylist(source.id);
    if (imported.tracks.length === 0) {
      throw new BadRequestException('Playlist ini tidak memiliki lagu yang bisa diimpor.');
    }
    const tracks = await this.matchSpotifyTracks(imported.tracks);
    return {
      sourceProvider: source.provider,
      name: imported.name,
      description: imported.description,
      coverUrl: imported.coverUrl,
      tracks,
    };
  }

  savePlaylist(
    userId: string,
    input: z.infer<typeof saveImportedPlaylistSchema>,
  ) {
    return this.playlists.createImportedPlaylist(userId, input);
  }

  private async getYouTubeMusicPlaylist(playlistId: string) {
    let playlistInfo: Awaited<ReturnType<YTMusicProvider['getPlaylistInfo']>>;
    try {
      playlistInfo = await this.ytmusic.getPlaylistInfo(playlistId);
    } catch {
      throw new BadGatewayException(
        'YouTube Music tidak dapat memuat playlist ini. Pastikan playlist bersifat publik.',
      );
    }
    this.validateTrackCount(playlistInfo.trackCount);

    let tracks: Awaited<ReturnType<YTMusicProvider['getPlaylistTracks']>>;
    try {
      tracks = await this.ytmusic.getPlaylistTracks(playlistId);
    } catch {
      throw new BadGatewayException(
        'YouTube Music gagal memuat lagu dari playlist ini.',
      );
    }
    return {
      sourceProvider: 'ytmusic' as const,
      name: playlistInfo.name,
      coverUrl: playlistInfo.artworkUrl,
      tracks: tracks.slice(0, MAX_IMPORT_TRACKS).map((track) => ({
        sourceTitle: track.title,
        sourceArtist: track.artist,
        sourceArtworkUrl: track.artworkUrl,
        matchedTrack: track,
      })),
    };
  }

  private async getSpotifyPlaylist(playlistId: string) {
    if (process.env.COFLYN_SCRAPR_ENABLED?.trim().toLowerCase() !== 'true') {
      throw new ServiceUnavailableException(
        'Impor Spotify belum diaktifkan. Set COFLYN_SCRAPR_ENABLED=true di server API.',
      );
    }

    let response: unknown;
    try {
      response = await spotmate.scrape(
        `https://open.spotify.com/playlist/${encodeURIComponent(playlistId)}`,
      );
    } catch {
      throw new BadGatewayException(
        'Coflyn Scrapr could not reach its Spotify metadata provider.',
      );
    }
    const playlist = parseSpotifyScraprPlaylist(response);
    let coverUrl: string | undefined;
    try {
      coverUrl = await this.fetchSpotifyPlaylistCover(playlistId);
    } catch (error) {
      console.warn('Could not fetch Spotify playlist cover.', error);
    }
    return { ...playlist, coverUrl };
  }

  private async fetchSpotifyPlaylistCover(playlistId: string) {
    const response = await fetch(
      `https://open.spotify.com/playlist/${encodeURIComponent(playlistId)}`,
      {
        headers: { Accept: 'text/html' },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok) {
      throw new BadGatewayException(
        'Spotify could not load the playlist cover.',
      );
    }
    return parseSpotifyPlaylistCover(await response.text());
  }

  private async matchSpotifyTracks(tracks: SpotifyMetadataTrack[]) {
    const previewTracks: Array<{
      sourceTitle: string;
      sourceArtist: string;
      sourceArtworkUrl?: string;
      matchedTrack: TrackSummary | null;
    }> = [];
    const batchSize = 5;

    for (let index = 0; index < tracks.length; index += batchSize) {
      const batch = tracks.slice(index, index + batchSize);
      let matchedBatch: typeof previewTracks;
      try {
        matchedBatch = await Promise.all(
          batch.map(async (sourceTrack) => {
            const candidates = await this.ytmusic.searchTracks(
              `${sourceTrack.title} ${sourceTrack.artist}`,
            );
            return {
              sourceTitle: sourceTrack.title,
              sourceArtist: sourceTrack.artist,
              sourceArtworkUrl: sourceTrack.artworkUrl,
              matchedTrack: findMatchingYouTubeTrack(sourceTrack, candidates),
            };
          }),
        );
      } catch {
        throw new BadGatewayException(
          'YouTube Music gagal mencocokkan lagu dari playlist Spotify.',
        );
      }
      previewTracks.push(...matchedBatch);
    }

    return previewTracks;
  }

  private validateTrackCount(trackCount: number) {
    if (trackCount > MAX_IMPORT_TRACKS) {
      throw new BadRequestException(
        `Playlist terlalu besar. Batas impor adalah ${MAX_IMPORT_TRACKS} lagu.`,
      );
    }
  }
}
