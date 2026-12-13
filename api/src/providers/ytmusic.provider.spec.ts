import { describe, expect, it, vi } from 'vitest';
import { YTMusicProvider } from './ytmusic.provider.js';

describe('YTMusicProvider', () => {
  it('returns empty list for blank query without calling client', async () => {
    const provider = new YTMusicProvider();
    await expect(provider.searchTracks('   ')).resolves.toEqual([]);
  });

  it('normalizes ytmusic-api songs into non-playable TrackSummary metadata', async () => {
    const provider = new YTMusicProvider();
    const fakeClient = {
      initialize: vi.fn().mockResolvedValue(undefined),
      searchSongs: vi.fn().mockResolvedValue([
        {
          type: 'SONG',
          videoId: 'abc123',
          name: 'Test Track',
          artist: { artistId: 'ar1', name: 'Test Artist' },
          artists: [{ artistId: 'ar1', name: 'Test Artist' }],
          album: { albumId: 'al1', name: 'Test Album' },
          duration: 210,
          explicit: false,
          thumbnails: [{ url: 'https://example.com/art.jpg', width: 544, height: 544 }],
        },
      ]),
    };
    fakeClient.initialize.mockResolvedValue(fakeClient);
    (provider as unknown as { client: typeof fakeClient }).client = fakeClient;

    const results = await provider.searchTracks('test');
    expect(results).toEqual([
      {
        id: 'ytmusic:abc123',
        title: 'Test Track',
        artist: 'Test Artist',
        artistId: 'ytmusic:ar1',
        album: 'Test Album',
        albumId: 'ytmusic:al1',
        durationSec: 210,
        artworkUrl: 'https://example.com/art.jpg',
        provider: 'ytmusic',
        externalId: 'abc123',
        playable: true,
      },
    ]);
  });

  it('returns the playlist artwork for import previews', async () => {
    const provider = new YTMusicProvider();
    const fakeClient = {
      initialize: vi.fn().mockResolvedValue(undefined),
      getPlaylist: vi.fn().mockResolvedValue({
        name: 'Road Trip',
        videoCount: 12,
        thumbnails: [
          { url: 'https://example.com/playlist-small.jpg', width: 120, height: 120 },
          { url: 'https://example.com/playlist-large.jpg', width: 544, height: 544 },
        ],
      }),
    };
    fakeClient.initialize.mockResolvedValue(fakeClient);
    (provider as unknown as { client: typeof fakeClient }).client = fakeClient;

    await expect(provider.getPlaylistInfo('playlist-1')).resolves.toEqual({
      name: 'Road Trip',
      trackCount: 12,
      artworkUrl: 'https://example.com/playlist-large.jpg',
    });
  });
});
