import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(backendDir, '..');
const rootEnvPath = path.resolve(rootDir, '.env');

if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}

const testDbUrl =
  process.env.TEST_DATABASE_URL ||
  (process.env.DATABASE_URL && process.env.DATABASE_URL.includes('test')
    ? process.env.DATABASE_URL
    : 'postgresql://eventsphere:eventsphere_dev_password@localhost:5433/eventsphere_test?schema=public');

if (!testDbUrl.includes('test')) {
  throw new Error(`Refusing to start E2E server against non-test DB: ${testDbUrl}`);
}

const e2ePort = Number(process.env.E2E_PORT || 5055);
process.env.NODE_ENV = 'test';
process.env.PORT = String(e2ePort);
process.env.DATABASE_URL = testDbUrl;
process.env.DIRECT_URL = testDbUrl;
process.env.ENABLE_SWAGGER = 'true';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'e2e_test_eventsphere_secret_key_at_least_32_characters';

const prisma = new PrismaClient({
  datasources: { db: { url: testDbUrl } },
});

async function seedE2EFixtures() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
  );

  const adminHash = await bcrypt.hash('E2eAdminPass123!', 10);
  await prisma.user.create({
    data: {
      name: 'E2E Admin',
      email: 'e2e-admin@eventsphere.local',
      passwordHash: adminHash,
      role: UserRole.ADMIN,
    },
  });

  await prisma.event.createMany({
    data: [
      {
        eventCode: 'EVT-E2E-TECH',
        name: 'Cloud Engineering Summit',
        description: 'Distributed systems and Kubernetes engineering conference.',
        venue: 'BIEC Bengaluru',
        category: 'Technology',
        dateTime: new Date('2028-06-15T09:30:00.000Z'),
        ticketPrice: '2000.00',
        totalSeats: 20,
        seatsAvailable: 20,
        imageUrl: '/images/events/cloud-engineering-summit.webp',
      },
      {
        eventCode: 'EVT-E2E-MUSIC',
        name: 'Live Music Festival',
        description: 'Open-air evening concert with indie headliners.',
        venue: 'JLN Stadium New Delhi',
        category: 'Music',
        dateTime: new Date('2028-07-10T14:00:00.000Z'),
        ticketPrice: '1500.00',
        totalSeats: 50,
        seatsAvailable: 50,
        imageUrl: '/images/events/live-music-festival.webp',
      },
      {
        eventCode: 'EVT-E2E-CONF',
        name: 'JavaScript Developers Conference',
        description: 'React, TypeScript, and Node.js testing practices.',
        venue: 'Nehru Centre Mumbai',
        category: 'Conference',
        dateTime: new Date('2028-08-05T05:00:00.000Z'),
        ticketPrice: '1200.00',
        totalSeats: 30,
        seatsAvailable: 30,
        imageUrl: '/images/events/javascript-developers-conference.webp',
      },
      {
        eventCode: 'EVT-E2E-FULL',
        name: 'National Football Championship',
        description: 'Premier stadium semifinal match.',
        venue: 'Salt Lake Stadium Kolkata',
        category: 'Sports',
        dateTime: new Date('2028-09-01T13:30:00.000Z'),
        ticketPrice: '999.00',
        totalSeats: 100,
        seatsAvailable: 0,
        imageUrl: '/images/events/national-football-championship.webp',
      },
    ],
  });
}

async function main() {
  const distAppPath = path.resolve(backendDir, 'dist/app.js');
  const distPrismaPath = path.resolve(backendDir, 'dist/config/prisma.js');
  if (!fs.existsSync(distAppPath)) {
    throw new Error('Backend build not found. Run `npm run build` before E2E tests.');
  }

  await seedE2EFixtures();

  const { createApp } = await import(pathToFileURL(distAppPath).href);
  const { checkDatabaseReadiness } = await import(pathToFileURL(distPrismaPath).href);
  const frontendDistDir = path.resolve(rootDir, 'frontend/dist');

  const app = createApp({
    checkDatabaseReadiness,
    serveStatic: true,
    frontendDistDir,
  });

  // Expose a test-only reset hook only when explicitly in E2E test mode? Not needed; fixtures are deterministic per project or unique user emails.
  const server = app.listen(e2ePort, '127.0.0.1', () => {
    console.log(`EventSphere E2E server listening on http://127.0.0.1:${e2ePort}`);
  });

  const close = async () => {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };
  process.on('SIGINT', close);
  process.on('SIGTERM', close);
}

main().catch(async (err) => {
  console.error('Failed to start E2E server:', err);
  await prisma.$disconnect();
  process.exit(1);
});
