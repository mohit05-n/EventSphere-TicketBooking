import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';

describe('GET /api/health', () => {
  it('returns 200 and service health status when database readiness succeeds', async () => {
    const app = createApp({ checkDatabaseReadiness: async () => true });
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.service).toBe('eventsphere-api');
    expect(response.body.database).toBe('connected');
    expect(typeof response.body.timestamp).toBe('string');
  });

  it('returns 503 when database readiness fails', async () => {
    const app = createApp({ checkDatabaseReadiness: async () => false });
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('degraded');
    expect(response.body.database).toBe('unavailable');
  });

  it('returns 404 JSON error for unknown /api routes', async () => {
    const app = createApp();
    const response = await request(app).get('/api/unknown-route');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
