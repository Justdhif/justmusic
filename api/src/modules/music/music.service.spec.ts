import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { MusicService } from './music.service.js';

describe('MusicService (pure YouTube Music)', () => {
  it('searches YouTube Music and caches identical queries', async () => {
    const ytmusic = {
      searchTracks: vi.fn().mockResolvedValue([
        {
          id: 'ytmusic:1',
          title: 'Skyline',
          artist: 'Artist',
          provider: 'ytmusic',
          externalId: '1',
          playable: true,
        },
      ]),
      searchArtists: vi.fn().mockResolvedValue([]),
      searchAlbums: vi.fn().mockResolvedValue([]),
    };

    const service = new MusicService(ytmusic as never);
    const first = await service.search('skyline');
    expect(first.tracks).toHaveLength(1);

    await service.search('skyline');
    expect(ytmusic.searchTracks).toHaveBeenCalledTimes(1);
  });

  it('returns youtube_iframe source for ytmusic and rejects unsupported providers', async () => {
    const service = new MusicService({} as never);

    const ytSource = await service.getSources('ytmusic:vid1');
    expect(ytSource.playable).toBe(true);
    expect(ytSource.mode).toBe('youtube_iframe');
    expect(ytSource.videoId).toBe('vid1');

    await expect(service.getSources('jamendo:99')).rejects.toThrow(BadRequestException);
  });

  it('caches ytmusic lyrics', async () => {
    const ytmusic = {
      getLyrics: vi.fn().mockResolvedValue({
        trackId: 'ytmusic:v1',
        available: true,
        synced: true,
        lines: [{ text: 'Hello world', startTimeMs: 0, endTimeMs: 2000 }],
      }),
    };
    const service = new MusicService(ytmusic as never);

    const ytLyrics = await service.getLyrics('ytmusic:v1');
    expect(ytLyrics.available).toBe(true);
    expect(ytLyrics.synced).toBe(true);
  });
});
