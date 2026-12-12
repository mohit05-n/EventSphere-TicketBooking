import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(backendDir, '..');
const frontendDistDir = path.resolve(rootDir, 'frontend/dist');
const distAppPath = path.resolve(backendDir, 'dist/app.js');

if (!fs.existsSync(path.join(frontendDistDir, 'index.html'))) {
  throw new Error(`Missing built frontend SPA at ${frontendDistDir}`);
}
if (!fs.existsSync(distAppPath)) {
  throw new Error(`Missing compiled backend app at ${distAppPath}`);
}

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'prod_smoke_test_secret_key_at_least_32_characters';
process.env.ENABLE_SWAGGER = 'true';

const { createApp } = await import(pathToFileURL(distAppPath).href);
const app = createApp({
  checkDatabaseReadiness: async () => true,
  serveStatic: true,
  frontendDistDir,
});

const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const address = server.address();
const port = typeof address === 'object' && address ? address.port : 5060;
const baseUrl = `http://127.0.0.1:${port}`;

try {
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200, 'Expected /api/health to return 200');

  const spaRes = await fetch(`${baseUrl}/events`);
  assert.equal(spaRes.status, 200, 'Expected SPA route /events to return 200');
  const spaHtml = await spaRes.text();
  assert.ok(spaHtml.includes('<div id="root">'), 'Expected SPA HTML to include #root');

  const imgRes = await fetch(`${baseUrl}/images/events/cloud-engineering-summit.webp`);
  assert.equal(imgRes.status, 200, 'Expected event WebP image to return 200');
  assert.ok(
    (imgRes.headers.get('content-type') || '').includes('image/webp'),
    'Expected image/webp content type',
  );

  const api404Res = await fetch(`${baseUrl}/api/does-not-exist`);
  assert.equal(api404Res.status, 404, 'Expected unknown /api route to return 404');
  const api404Body = await api404Res.json();
  assert.equal(api404Body?.error?.code, 'NOT_FOUND', 'Expected JSON NOT_FOUND error payload');

  console.log('Production build SPA, static assets, health, and API 404 smoke check passed.');
} finally {
  await new Promise((resolve) => server.close(resolve));
}
