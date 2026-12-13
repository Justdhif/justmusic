import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { YTMusicProvider } from '../../providers/ytmusic.provider.js';
import type {
  AlbumSummary,
  ArtistSummary,
  LyricsResponse,
  PlaybackSource,
  TrackSummary,
} from '../../shared/music.types.js';

export type SearchCategory = 'all' | 'tracks' | 'artists' | 'albums';

export interface SearchResponse {
  query: string;
  tracks: TrackSummary[];
  artists: ArtistSummary[];
  albums: AlbumSummary[];
  warnings: string[];
}

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const CACHE_TTL_MS = 5 * 60 * 1000;

@Injectable()
export class MusicService {
  private readonly cache = new Map<string, CacheEntry<unknown>>();

  constructor(private readonly ytmusic: YTMusicProvider) {}

  private getCached<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.value as T;
  }

  private setCached<T>(key: string, value: T): T {
    // shortcut: unbounded map size in-process; replace with LRU/Redis if memory grows
    this.cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
    return value;
  }

  private parseId(compositeId: string): { externalId: string } {
    const sep = compositeId.indexOf(':');
    if (sep <= 0 || sep === compositeId.length - 1) {
      throw new BadRequestException('Invalid track/artist/album ID format');
    }
    const provider = compositeId.slice(0, sep);
    const externalId = compositeId.slice(sep + 1);
    if (provider !== 'ytmusic') {
      throw new BadRequestException(`Unsupported provider: ${provider}`);
    }
    return { externalId };
  }

  async getHome() {
    const cached = this.getCached<{ trending: TrackSummary[]; recommended: TrackSummary[] }>('home');
    if (cached) return cached;

    const [trending, recommended] = await Promise.all([
      this.ytmusic.searchTracks('top hits').catch(() => []),
      this.ytmusic.searchTracks('trending music').catch(() => []),
    ]);

    return this.setCached('home', {
      trending: trending.slice(0, 8),
      recommended: recommended.slice(0, 8),
    });
  }

  async search(rawQuery: string, category: SearchCategory = 'all'): Promise<SearchResponse> {
    const query = rawQuery.trim();
    if (!query) {
      return { query: '', tracks: [], artists: [], albums: [], warnings: [] };
    }

    const cacheKey = `search:${category}:${query.toLowerCase()}`;
    const cached = this.getCached<SearchResponse>(cacheKey);
    if (cached) return cached;

    const wantTracks = category === 'all' || category === 'tracks';
    const wantArtists = category === 'all' || category === 'artists';
    const wantAlbums = category === 'all' || category === 'albums';

    const warnings: string[] = [];

    const [ytTracks, ytArtists, ytAlbums] = await Promise.allSettled([
      wantTracks ? this.ytmusic.searchTracks(query) : Promise.resolve([]),
      wantArtists ? this.ytmusic.searchArtists(query) : Promise.resolve([]),
      wantAlbums ? this.ytmusic.searchAlbums(query) : Promise.resolve([]),
    ]);

    const collect = <T>(res: PromiseSettledResult<T[]>, label: string): T[] => {
      if (res.status === 'fulfilled') return res.value;
      warnings.push(`${label} unavailable`);
      return [];
    };

    const result: SearchResponse = {
      query,
      tracks: collect(ytTracks, 'YouTube Music tracks'),
      artists: collect(ytArtists, 'YouTube Music artists'),
      albums: collect(ytAlbums, 'YouTube Music albums'),
      warnings: Array.from(new Set(warnings)),
    };

    return this.setCached(cacheKey, result);
  }

  async getTrack(id: string) {
    const { externalId } = this.parseId(id);
    const track = await this.ytmusic.getTrack(externalId);
    if (!track) throw new NotFoundException('Track not found');
    return track;
  }

  async getArtist(id: string) {
    const { externalId } = this.parseId(id);
    const artist = await this.ytmusic.getArtist(externalId);
    if (!artist) throw new NotFoundException('Artist not found');
    return artist;
  }

  async getAlbum(id: string) {
    const { externalId } = this.parseId(id);
    const album = await this.ytmusic.getAlbum(externalId);
    if (!album) throw new NotFoundException('Album not found');
    return album;
  }

  async getSources(trackId: string): Promise<PlaybackSource> {
    const { externalId } = this.parseId(trackId);
    return {
      trackId,
      provider: 'ytmusic',
      mode: 'youtube_iframe',
      playable: true,
      videoId: externalId,
      attribution: 'YouTube Music via official YouTube IFrame Player',
    };
  }

  async getLyrics(trackId: string): Promise<LyricsResponse> {
    const cacheKey = `lyrics:${trackId}`;
    const cached = this.getCached<LyricsResponse>(cacheKey);
    if (cached) return cached;

    const { externalId } = this.parseId(trackId);
    const lyrics = await this.ytmusic.getLyrics(externalId).catch(() => ({
      trackId,
      available: false,
      synced: false,
      lines: [],
      reason: 'Lyrics temporarily unavailable',
    }));
    return this.setCached(cacheKey, lyrics);
  }
}
