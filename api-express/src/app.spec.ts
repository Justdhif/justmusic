import { describe, expect, it } from 'vitest';
import request from 'supertest';
import vercelApp, { createApp } from './app.js';

describe('Express API', () => {
  const app = createApp();

  it('serves the public health endpoint', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', service: 'api' });
  });

  it('exports the Express app as the Vercel entrypoint', async () => {
    const response = await request(vercelApp).get('/api/v1/health');

    expect(response.status).toBe(200);
  });

  it('requires a bearer token for feature endpoints', async () => {
    const response = await request(app).get('/api/v1/library');

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Neon Auth is not configured');
  });

  it('requires a bearer token to update listening progress', async () => {
    const response = await request(app)
      .patch('/api/v1/history/00000000-0000-0000-0000-000000000001')
      .send({ positionSec: 12 });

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
