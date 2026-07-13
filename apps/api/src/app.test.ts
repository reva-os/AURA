import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { healthResponseSchema } from '@aura/shared';
import { createApp } from './app.js';

describe('GET /api/v1/health', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp({ logger: false });
  });

  afterEach(async () => {
    await app.close();
  });

  it('reports the API as ready through its public HTTP interface', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/health' });

    expect(response.statusCode).toBe(200);
    expect(healthResponseSchema.parse(response.json())).toMatchObject({
      status: 'ok',
      service: 'api',
    });
  });

  it('exposes a separate readiness endpoint', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/v1/ready' });

    expect(response.statusCode).toBe(200);
    expect(healthResponseSchema.parse(response.json()).status).toBe('ok');
  });
});
