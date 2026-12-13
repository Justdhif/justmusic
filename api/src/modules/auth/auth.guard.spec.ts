import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { AuthGuard } from './auth.guard.js';

describe('AuthGuard (Neon Auth JWKS)', () => {
  it('throws UnauthorizedException when NEON_AUTH_BASE_URL is missing', async () => {
    delete process.env.NEON_AUTH_BASE_URL;
    const guard = new AuthGuard();
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: {} }),
      }),
    };
    await expect(guard.canActivate(ctx as never)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('throws UnauthorizedException when Authorization header is missing', async () => {
    process.env.NEON_AUTH_BASE_URL = 'https://example.neonauth.test/neondb/auth';
    const guard = new AuthGuard();
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: {} }),
      }),
    };
    await expect(guard.canActivate(ctx as never)).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
