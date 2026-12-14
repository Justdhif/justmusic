import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';

describe('Express API', () => {
  const app = createApp();

  it('serves the public health endpoint', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', service: 'api' });
  });

  it('requires a bearer token for feature endpoints', async () => {
    const response = await request(app).get('/api/v1/library');

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Neon Auth is not configured');
  });

  it('returns not found for paths that do not match an endpoint', async () => {
    const response = await request(app).get('/api/v1/not-a-route');

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Route not found');
  });

  it('returns the Vercel root status response', async () => {
    const response = await request(app).get('/');

    expect(response.status).toBe(200);
    expect(response.body.health).toBe('/api/v1/health');
  });
});
