import { HttpException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { RateLimitGuard } from './rate-limit.guard.js';

describe('RateLimitGuard', () => {
  it('allows requests under limit and blocks once exceeded', () => {
    const guard = new RateLimitGuard();
    const setHeader = vi.fn();
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ ip: '127.0.0.1' }),
        getResponse: () => ({ setHeader }),
      }),
    };

    for (let i = 0; i < 120; i++) {
      expect(guard.canActivate(ctx as never)).toBe(true);
    }

    expect(() => guard.canActivate(ctx as never)).toThrow(HttpException);
  });
});
