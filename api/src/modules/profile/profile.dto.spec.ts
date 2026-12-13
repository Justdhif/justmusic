import { describe, expect, it } from 'vitest';
import { completeProfileSchema } from './profile.dto.js';

describe('complete profile validation', () => {
  it('normalizes usernames and trims the display name', () => {
    expect(
      completeProfileSchema.parse({
        displayName: '  Taylor Swift  ',
        username: 'Taylor_Swift',
      }),
    ).toEqual({
      displayName: 'Taylor Swift',
      username: 'taylor_swift',
    });
  });

  it('rejects usernames outside the supported format and length', () => {
    for (const username of ['ab', 'has space', 'name-with-dash', 'x'.repeat(21)]) {
      expect(
        completeProfileSchema.safeParse({
          displayName: 'Taylor Swift',
          username,
        }).success,
      ).toBe(false);
    }
  });
});
