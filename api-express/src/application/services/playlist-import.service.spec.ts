import { describe, expect, it } from 'vitest';
import { parseSpotifyPlaylistCover } from './playlist-import.service.js';

describe('parseSpotifyPlaylistCover', () => {
  it('reads the playlist cover from Spotify Open Graph metadata', () => {
    const coverUrl =
      'https://mosaic.scdn.co/640/ab67616d00001e0218f8847562d1f5392b55fc00ab67616d00001e021da9af2bd3145ec9c46d7b68ab67616d00001e024664e532e1d009f5b6686d3fab67616d00001e02ed21fa1d3d6a6b66242d7810';
    const html = `<meta content="${coverUrl}" property="og:image"/>`;

    expect(parseSpotifyPlaylistCover(html)).toBe(coverUrl);
  });

  it('ignores missing and insecure cover URLs', () => {
    expect(parseSpotifyPlaylistCover('<html></html>')).toBeUndefined();
    expect(
      parseSpotifyPlaylistCover(
        '<meta property="og:image" content="http://example.com/cover.jpg"/>',
      ),
    ).toBeUndefined();
  });
});
