import { describe, expect, it } from 'vitest';
import {
  playbackProgressSchema,
  recordPlaybackSchema,
} from './library.dto.js';

describe('listening history validation', () => {
  it('accepts a non-negative integer playback position', () => {
    expect(playbackProgressSchema.safeParse({ positionSec: 42 }).success).toBe(
      true,
    );
    expect(
      recordPlaybackSchema.safeParse({
        title: 'Track',
        artist: 'Artist',
        provider: 'ytmusic',
        externalId: 'video-id',
        positionSec: 42,
      }).success,
    ).toBe(true);
  });

  it('rejects negative and fractional playback positions', () => {
    expect(playbackProgressSchema.safeParse({ positionSec: -1 }).success).toBe(
      false,
    );
    expect(
      recordPlaybackSchema.safeParse({
        title: 'Track',
        provider: 'ytmusic',
        externalId: 'video-id',
        positionSec: 1.5,
      }).success,
    ).toBe(false);
  });
});
