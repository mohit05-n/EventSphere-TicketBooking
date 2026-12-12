import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';

describe('OpenAPI docs and static SPA serving', () => {
  let tempStaticDir: string;

  beforeAll(() => {
    tempStaticDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eventsphere-spa-unit-'));
    fs.mkdirSync(path.join(tempStaticDir, 'assets'), { recursive: true });
    fs.writeFileSync(
      path.join(tempStaticDir, 'index.html'),
      '<!doctype html><html><body><div id="root"></div></body></html>',
      'utf8',
    );
    fs.writeFileSync(path.join(tempStaticDir, 'assets', 'health.txt'), 'ok', 'utf8');
  });

  afterAll(() => {
    if (tempStaticDir) {
      fs.rmSync(tempStaticDir, { recursive: true, force: true });
    }
  });

  it('exposes /api/docs.json and /api/docs Swagger UI', async () => {
    const app = createApp();

    const jsonRes = await request(app).get('/api/docs.json');
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.openapi).toBe('3.0.3');
    expect(jsonRes.body.paths['/api/auth/register']).toBeDefined();
    expect(jsonRes.body.paths['/api/events/{id}/book']).toBeDefined();
    expect(jsonRes.body.paths['/api/bookings/{id}/cancel']).toBeDefined();

    const uiRes = await request(app).get('/api/docs/');
    expect(uiRes.status).toBe(200);
    expect(uiRes.text).toContain('EventSphere API Documentation');
    expect(uiRes.text).toContain('id="swagger-ui"');
  });

  it('serves static assets and SPA fallback for non-API routes without intercepting /api 404s', async () => {
    const app = createApp({ serveStatic: true, frontendDistDir: tempStaticDir });

    const assetRes = await request(app).get('/assets/health.txt');
    expect(assetRes.status).toBe(200);
    expect(assetRes.text).toBe('ok');

    const spaRes = await request(app).get('/events');
    expect(spaRes.status).toBe(200);
    expect(spaRes.text).toContain('<div id="root">');

    const api404 = await request(app).get('/api/does-not-exist');
    expect(api404.status).toBe(404);
    expect(api404.body.error.code).toBe('NOT_FOUND');
  });
});
