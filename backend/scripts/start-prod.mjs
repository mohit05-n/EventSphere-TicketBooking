import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(backendDir, '..');

if (!process.env.DIRECT_URL && process.env.DATABASE_URL) {
  process.env.DIRECT_URL = process.env.DATABASE_URL;
}

function resolvePrismaCliEntrypoint() {
  const candidates = [
    path.resolve(rootDir, 'node_modules/prisma/build/index.js'),
    path.resolve(backendDir, 'node_modules/prisma/build/index.js'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

async function main() {
  if (process.env.SKIP_STARTUP_MIGRATIONS !== 'true') {
    const prismaCli = resolvePrismaCliEntrypoint();
    if (!prismaCli) {
      throw new Error(
        'Prisma CLI runtime not found in production image. Ensure prisma is installed in dependencies.',
      );
    }

    const schemaPath = path.resolve(backendDir, 'prisma/schema.prisma');
    console.log('Running pending Prisma migrations before starting EventSphere server...');
    const migration = spawnSync(
      process.execPath,
      [prismaCli, 'migrate', 'deploy', '--schema', schemaPath],
      {
        cwd: backendDir,
        stdio: 'inherit',
        env: process.env,
      },
    );

    if (migration.status !== 0) {
      throw new Error(`Prisma migrate deploy exited with code ${migration.status ?? 'unknown'}`);
    }
  }

  const serverEntry = pathToFileURL(path.resolve(backendDir, 'dist/server.js')).href;
  await import(serverEntry);
}

main().catch((err) => {
  console.error('Production startup failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
