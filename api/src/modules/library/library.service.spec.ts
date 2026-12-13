import { describe, expect, it } from 'vitest';
import { trackRefSchema } from './library.dto.js';

describe('Library DTO', () => {
  it('validates track reference payload', () => {
    expect(
      trackRefSchema.safeParse({
        title: 'Midnight Horizon',
        provider: 'jamendo',
        externalId: 'demo-1',
      }).success,
    ).toBe(true);

    expect(
      trackRefSchema.safeParse({
        title: '',
        provider: 'jamendo',
        externalId: 'demo-1',
      }).success,
    ).toBe(false);
  });
});
