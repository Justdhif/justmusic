import { Injectable } from '@nestjs/common';
import * as ytmusicApi from 'ytmusic-api';
import type {
  AlbumDetailed,
  AlbumFull,
  ArtistDetailed,
  ArtistFull,
  PlaylistFull,
  SongDetailed,
  SongFull,
  TimedLyric,
  VideoDetailed,
} from 'ytmusic-api';
import type {
  AlbumDetail,
  AlbumSummary,
  ArtistDetail,
  ArtistSummary,
  LyricsResponse,
  MusicProviderAdapter,
  TrackSummary,
} from '../shared/music.types.js';

interface YTMusicClient {
  initialize(): Promise<YTMusicClient>;
  searchSongs(query: string): Promise<SongDetailed[]>;
  searchArtists(query: string): Promise<ArtistDetailed[]>;
  searchAlbums(query: string): Promise<AlbumDetailed[]>;
  getSong(videoId: string): Promise<SongFull>;
  getArtist(artistId: string): Promise<ArtistFull>;
  getAlbum(albumId: string): Promise<AlbumFull>;
  getPlaylist(playlistId: string): Promise<PlaylistFull>;
  getPlaylistVideos(playlistId: string): Promise<VideoDetailed[]>;
  getTimedLyrics(videoId: string): Promise<TimedLyric[] | null>;
  getLyrics(videoId: string): Promise<string[] | null>;
}

// Normalize ytmusic-api's CJS/ESM export shape at the package boundary.
const YTMusic = ytmusicApi.default as unknown as new () => YTMusicClient;

function pickThumbnail(
  thumbnails?: Array<{ url: string; width?: number }>,
  videoId?: string,
): string | undefined {
  if (thumbnails && thumbnails.length > 0) {
    const best = [...thumbnails].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0];
    if (best?.url) return best.url;
  }
  return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : undefined;
}

@Injectable()
export class YTMusicProvider implements MusicProviderAdapter {
  readonly name = 'ytmusic' as const;
  private client = new YTMusic();
  private initPromise: Promise<YTMusicClient> | null = null;

  private ensureClient(): Promise<YTMusicClient> {
    if (!this.initPromise) {
      this.initPromise = this.client.initialize().catch((err) => {
        this.initPromise = null;
        throw err;
      });
    }
    return this.initPromise;
  }

  async searchTracks(query: string): Promise<TrackSummary[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const client = await this.ensureClient();
    const songs = await client.searchSongs(trimmed);

    return songs.map((song) => ({
      id: `ytmusic:${song.videoId}`,
      title: song.name,
      artist: song.artist.name,
      artistId: song.artist.artistId ? `ytmusic:${song.artist.artistId}` : undefined,
      album: song.album?.name,
      albumId: song.album?.albumId ? `ytmusic:${song.album.albumId}` : undefined,
      durationSec: song.duration ?? undefined,
      artworkUrl: pickThumbnail(song.thumbnails, song.videoId),
      provider: this.name,
      externalId: song.videoId,
      playable: true,
    }));
  }

  async searchArtists(query: string): Promise<ArtistSummary[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const client = await this.ensureClient();
    const artists = await client.searchArtists(trimmed);

    return artists.map((a) => ({
      id: `ytmusic:${a.artistId}`,
      name: a.name,
      artworkUrl: pickThumbnail(a.thumbnails),
      provider: this.name,
      externalId: a.artistId,
    }));
  }

  async searchAlbums(query: string): Promise<AlbumSummary[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const client = await this.ensureClient();
    const albums = await client.searchAlbums(trimmed);

    return albums.map((al) => ({
      id: `ytmusic:${al.albumId}`,
      title: al.name,
      artist: al.artist.name,
      releaseDate: al.year ? String(al.year) : undefined,
      artworkUrl: pickThumbnail(al.thumbnails),
      provider: this.name,
      externalId: al.albumId,
    }));
  }

  async getTrack(videoId: string): Promise<TrackSummary | null> {
    const client = await this.ensureClient();
    const song = await client.getSong(videoId);
    if (!song) return null;

    return {
      id: `ytmusic:${song.videoId}`,
      title: song.name,
      artist: song.artist.name,
      artistId: song.artist.artistId ? `ytmusic:${song.artist.artistId}` : undefined,
      durationSec: song.duration ?? undefined,
      artworkUrl: pickThumbnail(song.thumbnails, song.videoId),
      provider: this.name,
      externalId: song.videoId,
      playable: true,
    };
  }

  async getArtist(artistId: string): Promise<ArtistDetail | null> {
    const client = await this.ensureClient();
    const artist = await client.getArtist(artistId);
    if (!artist) return null;

    return {
      id: `ytmusic:${artist.artistId}`,
      name: artist.name,
      artworkUrl: pickThumbnail(artist.thumbnails),
      provider: this.name,
      externalId: artist.artistId,
      topTracks: (artist.topSongs ?? []).map((song) => ({
        id: `ytmusic:${song.videoId}`,
        title: song.name,
        artist: song.artist.name,
        artistId: song.artist.artistId ? `ytmusic:${song.artist.artistId}` : undefined,
        album: song.album?.name,
        albumId: song.album?.albumId ? `ytmusic:${song.album.albumId}` : undefined,
        durationSec: song.duration ?? undefined,
        artworkUrl: pickThumbnail(song.thumbnails, song.videoId),
        provider: this.name,
        externalId: song.videoId,
        playable: true,
      })),
      albums: (artist.topAlbums ?? []).map((al) => ({
        id: `ytmusic:${al.albumId}`,
        title: al.name,
        artist: al.artist.name,
        releaseDate: al.year ? String(al.year) : undefined,
        artworkUrl: pickThumbnail(al.thumbnails),
        provider: this.name,
        externalId: al.albumId,
      })),
    };
  }

  async getAlbum(albumId: string): Promise<AlbumDetail | null> {
    const client = await this.ensureClient();
    const album = await client.getAlbum(albumId);
    if (!album) return null;
    const albumArt = pickThumbnail(album.thumbnails);

    return {
      id: `ytmusic:${album.albumId}`,
      title: album.name,
      artist: album.artist.name,
      releaseDate: album.year ? String(album.year) : undefined,
      artworkUrl: albumArt,
      provider: this.name,
      externalId: album.albumId,
      tracks: (album.songs ?? []).map((song) => ({
        id: `ytmusic:${song.videoId}`,
        title: song.name,
        artist: song.artist.name,
        artistId: song.artist.artistId ? `ytmusic:${song.artist.artistId}` : undefined,
        album: album.name,
        albumId: `ytmusic:${album.albumId}`,
        durationSec: song.duration ?? undefined,
        artworkUrl: pickThumbnail(song.thumbnails, song.videoId) ?? albumArt,
        provider: this.name,
        externalId: song.videoId,
        playable: true,
      })),
    };
  }

  async getPlaylistInfo(playlistId: string) {
    const client = await this.ensureClient();
    const playlist = await client.getPlaylist(playlistId);
    return {
      name: playlist.name,
      trackCount: playlist.videoCount,
      artworkUrl: pickThumbnail(playlist.thumbnails),
    };
  }

  async getPlaylistTracks(playlistId: string): Promise<TrackSummary[]> {
    const client = await this.ensureClient();
    const videos = await client.getPlaylistVideos(playlistId);
    return videos.map((video) => ({
      id: `ytmusic:${video.videoId}`,
      title: video.name,
      artist: video.artist.name,
      durationSec: video.duration ?? undefined,
      artworkUrl: pickThumbnail(video.thumbnails, video.videoId),
      provider: this.name,
      externalId: video.videoId,
      playable: true,
    }));
  }

  async getLyrics(videoId: string): Promise<LyricsResponse> {
    const trackId = `ytmusic:${videoId}`;
    const client = await this.ensureClient();

    const timed = await client.getTimedLyrics(videoId).catch(() => null);
    if (timed && timed.length > 0) {
      return {
        trackId,
        available: true,
        synced: true,
        source: 'YouTube Music',
        lines: timed.map((line) => ({
          text: line.text,
          startTimeMs: line.startTime,
          endTimeMs: line.endTime,
        })),
      };
    }

    const plain = await client.getLyrics(videoId).catch(() => null);
    if (plain && plain.length > 0) {
      return {
        trackId,
        available: true,
        synced: false,
        source: 'YouTube Music',
        lines: plain.map((text) => ({ text })),
      };
    }

    return {
      trackId,
      available: false,
      synced: false,
      lines: [],
      reason: 'Lyrics not available for this track',
    };
  }
}
