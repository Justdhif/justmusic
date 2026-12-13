import { describe, expect, it, vi } from 'vitest';
import { BadGatewayException, BadRequestException } from '@nestjs/common';
import {
  findMatchingYouTubeTrack,
  parsePlaylistSourceUrl,
  parseSpotifyScraprPlaylist,
  PlaylistImportService,
} from './playlist-import.service.js';

const { scrapeSpotifyPlaylist } = vi.hoisted(() => ({
  scrapeSpotifyPlaylist: vi.fn(),
}));

vi.mock('@coflyn/scrapr/lib/spotify/spotmate/index.js', () => ({
  default: { scrape: scrapeSpotifyPlaylist },
}));

describe('parsePlaylistSourceUrl', () => {
  it('accepts YouTube Music playlist links', () => {
    expect(
      parsePlaylistSourceUrl(
        'https://music.youtube.com/playlist?list=PLabcdefgh1234',
      ),
    ).toEqual({ provider: 'ytmusic', id: 'PLabcdefgh1234' });
  });

  it('accepts Spotify playlist links', () => {
    expect(
      parsePlaylistSourceUrl(
        'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=share',
      ),
    ).toEqual({ provider: 'spotify', id: '37i9dQZF1DXcBWIGoYBM5M' });
  });

  it('rejects unsupported hosts and playlist URL types', () => {
    expect(() =>
      parsePlaylistSourceUrl(
        'https://example.com/playlist?list=PLabcdefgh1234',
      ),
    ).toThrow(BadRequestException);
    expect(() =>
      parsePlaylistSourceUrl('https://open.spotify.com/track/37i9dQZF1DXcBWIGoYBM5M'),
    ).toThrow(BadRequestException);
  });
});

describe('parseSpotifyScraprPlaylist', () => {
  it('maps playlist and track metadata while ignoring scraper download links', () => {
    expect(
      parseSpotifyScraprPlaylist({
        status: true,
        result: {
          title: 'Artist - Roadtrip (1 tracks)',
          description: 'Songs for the drive',
          thumbnail: 'https://images.example/playlist.jpg',
          tracks: [
            {
              title: 'First song',
              artist: 'Artist',
              thumbnail: 'https://images.example/cover.jpg',
            },
          ],
          downloads: [{ type: 'audio', url: 'https://example.com/audio.mp3' }],
        },
      }),
    ).toEqual({
      name: 'Roadtrip',
      description: 'Songs for the drive',
      coverUrl: 'https://images.example/playlist.jpg',
      tracks: [
        {
          title: 'First song',
          artist: 'Artist',
          artworkUrl: 'https://images.example/cover.jpg',
        },
      ],
    });
  });

  it('rejects scraper errors and accepts Spotify tracks without source IDs', () => {
    expect(() =>
      parseSpotifyScraprPlaylist({
        status: false,
        message: 'Playlist is private',
      }),
    ).toThrow(BadGatewayException);
    expect(() =>
      parseSpotifyScraprPlaylist({
        status: true,
        result: {
          title: 'Playlist',
          tracks: [{ title: 'First song' }],
        },
      }),
    ).not.toThrow();
  });

  it('enforces the playlist import limit', () => {
    const tracks = Array.from({ length: 251 }, (_, index) => ({
      title: `Track ${index}`,
    }));

    expect(() =>
      parseSpotifyScraprPlaylist({
        status: true,
        result: { title: 'Large playlist', tracks },
      }),
    ).toThrow(BadRequestException);
  });
});

describe('findMatchingYouTubeTrack', () => {
  it('matches Spotify metadata to a playable YouTube Music result', () => {
    const matchedTrack = {
      id: 'ytmusic:video-1',
      title: 'First Song',
      artist: 'The Artist',
      provider: 'ytmusic' as const,
      externalId: 'video-1',
      playable: true,
    };

    expect(
      findMatchingYouTubeTrack(
        { title: 'First Song', artist: 'The Artist' },
        [
          {
            ...matchedTrack,
            title: 'First Song - Live',
          },
          matchedTrack,
        ],
      ),
    ).toEqual(matchedTrack);
  });

  it('does not match a similarly named song by a different artist', () => {
    expect(
      findMatchingYouTubeTrack(
        { title: 'First Song', artist: 'The Artist' },
        [
          {
            id: 'ytmusic:video-2',
            title: 'First Song',
            artist: 'Another Artist',
            provider: 'ytmusic',
            externalId: 'video-2',
            playable: true,
          },
        ],
      ),
    ).toBeNull();
  });
});

describe('PlaylistImportService.previewPlaylist', () => {
  it('resolves Spotify metadata to playable YouTube Music tracks without saving', async () => {
    const previousFlag = process.env.COFLYN_SCRAPR_ENABLED;
    process.env.COFLYN_SCRAPR_ENABLED = 'true';
    scrapeSpotifyPlaylist.mockResolvedValue({
      status: true,
      result: {
        title: 'The Artist - Roadtrip (1 tracks)',
        thumbnail: 'https://images.example/playlist.jpg',
        tracks: [{ title: 'First Song', artist: 'The Artist' }],
      },
    });
    const matchedTrack = {
      id: 'ytmusic:video-1',
      title: 'First Song',
      artist: 'The Artist',
      provider: 'ytmusic' as const,
      externalId: 'video-1',
      playable: true,
    };
    const ytmusic = {
      searchTracks: vi.fn().mockResolvedValue([matchedTrack]),
    };
    const createImportedPlaylist = vi.fn();
    const playlists = { createImportedPlaylist };
    const service = new PlaylistImportService(ytmusic as never, playlists as never);

    try {
      const preview = await service.previewPlaylist(
        'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
      );

      expect(preview).toEqual({
        sourceProvider: 'spotify',
        name: 'Roadtrip',
        description: undefined,
        coverUrl: 'https://images.example/playlist.jpg',
        tracks: [
          {
            sourceTitle: 'First Song',
            sourceArtist: 'The Artist',
            sourceArtworkUrl: undefined,
            matchedTrack,
          },
        ],
      });
      expect(createImportedPlaylist).not.toHaveBeenCalled();
    } finally {
      if (previousFlag === undefined) {
        delete process.env.COFLYN_SCRAPR_ENABLED;
      } else {
        process.env.COFLYN_SCRAPR_ENABLED = previousFlag;
      }
      scrapeSpotifyPlaylist.mockReset();
    }
  });
});
