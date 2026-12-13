import { describe, expect, it } from 'vitest';
import {
  getAvatarInitials,
  isGoogleAvatarUrl,
} from './profile-avatar.service.js';
import {
  avatarUploadUrlSchema,
  MAX_AVATAR_BYTES,
} from './profile-avatar.dto.js';

describe('profile avatar validation', () => {
  it('uses the first two characters of the name for initials', () => {
    expect(getAvatarInitials('Taylor Swift')).toBe('TA');
    expect(getAvatarInitials('  a ')).toBe('A');
  });

  it('accepts only HTTPS Google-hosted avatar URLs', () => {
    expect(
      isGoogleAvatarUrl('https://lh3.googleusercontent.com/a/profile-photo'),
    ).toBe(true);
    expect(
      isGoogleAvatarUrl('https://googleusercontent.com.attacker.test/photo'),
    ).toBe(false);
    expect(isGoogleAvatarUrl('http://lh3.googleusercontent.com/photo')).toBe(
      false,
    );
  });

  it('limits custom uploads to supported image types and five megabytes', () => {
    expect(
      avatarUploadUrlSchema.safeParse({
        contentType: 'image/png',
        fileSize: MAX_AVATAR_BYTES,
      }).success,
    ).toBe(true);
    expect(
      avatarUploadUrlSchema.safeParse({
        contentType: 'image/svg+xml',
        fileSize: 1024,
      }).success,
    ).toBe(false);
    expect(
      avatarUploadUrlSchema.safeParse({
        contentType: 'image/png',
        fileSize: MAX_AVATAR_BYTES + 1,
      }).success,
    ).toBe(false);
  });
});
