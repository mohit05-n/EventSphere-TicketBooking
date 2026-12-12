import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '..');
const rootEnvPath = path.resolve(backendDir, '..', '.env');

if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}

const testUrl =
  process.env.TEST_DATABASE_URL ||
  'postgresql://eventsphere:eventsphere_dev_password@localhost:5433/eventsphere_test?schema=public';

if (!testUrl.includes('test')) {
  console.error(`Refusing to migrate non-test database URL: ${testUrl}`);
  process.exit(1);
}

const prismaBin = path.resolve(
  backendDir,
  '..',
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'prisma.cmd' : 'prisma',
);

const result = spawnSync(prismaBin, ['migrate', 'deploy'], {
  cwd: backendDir,
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: {
    ...process.env,
    DATABASE_URL: testUrl,
    DIRECT_URL: testUrl,
  },
});

process.exit(result.status ?? 1);
