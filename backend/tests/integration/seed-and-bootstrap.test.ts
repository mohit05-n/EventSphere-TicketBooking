import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { BookingStatus, UserRole } from '@prisma/client';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../../src/config/env';
import { prisma } from '../../src/config/prisma';
import { assertTestDatabase, disconnectTestDatabase, resetTestDatabase } from '../helpers/testDb';

const backendDir = path.resolve(__dirname, '../..');
const rootDir = path.resolve(backendDir, '..');
const tsxCli = path.resolve(rootDir, 'node_modules/tsx/dist/cli.mjs');

function runScript(scriptRelPath: string, extraEnv: Record<string, string>) {
  assertTestDatabase();
  const childEnv: Record<string, string> = {
    ...(process.env as Record<string, string>),
    DATABASE_URL: env.DATABASE_URL,
    DIRECT_URL: env.DATABASE_URL,
    ...extraEnv,
  };

  return spawnSync(process.execPath, [tsxCli, path.resolve(backendDir, scriptRelPath)], {
    cwd: backendDir,
    env: childEnv,
    encoding: 'utf8',
    timeout: 30000,
  });
}

describe('Database seed and production admin bootstrap scripts', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('refuses production seeding when ALLOW_DEMO_SEED is not true', () => {
    const res = runScript('prisma/seed.ts', {
      NODE_ENV: 'production',
      ALLOW_DEMO_SEED: 'false',
    });

    expect(res.status).not.toBe(0);
    expect(res.stderr + res.stdout).toMatch(/Refusing to run demo seed in production/i);
  });

  it('seeds only the 12 fictional events with unique WebP images and creates zero demo user or admin accounts in production', async () => {
    const first = runScript('prisma/seed.ts', {
      NODE_ENV: 'production',
      ALLOW_DEMO_SEED: 'true',
    });
    expect(first.status).toBe(0);

    const events = await prisma.event.findMany({ orderBy: { eventCode: 'asc' } });
    expect(events).toHaveLength(12);
    for (const evt of events) {
      expect(evt.imageUrl).toMatch(/^\/images\/events\/[a-z0-9-]+\.webp$/);
    }
    expect(new Set(events.map((e) => e.imageUrl)).size).toBe(12);

    // Crucial production security invariant: no predefined demo users/admins created
    const users = await prisma.user.findMany();
    expect(users).toHaveLength(0);

    // Verify re-running production seed is idempotent and preserves existing bookings & seats
    const realUser = await prisma.user.create({
      data: {
        name: 'Real Customer',
        email: 'customer@example.com',
        passwordHash: 'hashed-pw',
        role: UserRole.USER,
      },
    });
    const targetEvent = events.find((e) => e.seatsAvailable > 2)!;
    const originalAvailable = targetEvent.seatsAvailable;
    await prisma.event.update({
      where: { id: targetEvent.id },
      data: { seatsAvailable: originalAvailable - 2 },
    });
    await prisma.booking.create({
      data: {
        bookingReference: 'BKG-PRODTEST',
        userId: realUser.id,
        eventId: targetEvent.id,
        tickets: 2,
        pricePerTicket: targetEvent.ticketPrice,
        totalPrice: targetEvent.ticketPrice.mul(2),
        status: BookingStatus.CONFIRMED,
        eventCodeSnapshot: targetEvent.eventCode,
        eventNameSnapshot: targetEvent.name,
        eventVenueSnapshot: targetEvent.venue,
        eventDateTimeSnapshot: targetEvent.dateTime,
      },
    });

    const second = runScript('prisma/seed.ts', {
      NODE_ENV: 'production',
      ALLOW_DEMO_SEED: 'true',
    });
    expect(second.status).toBe(0);

    const afterEvent = await prisma.event.findUniqueOrThrow({ where: { id: targetEvent.id } });
    expect(afterEvent.seatsAvailable).toBe(originalAvailable - 2);
    expect(await prisma.booking.count()).toBe(1);
    expect(await prisma.user.count()).toBe(1);
  });

  it('preserves local development demo user and admin accounts when NODE_ENV is development', async () => {
    const res = runScript('prisma/seed.ts', {
      NODE_ENV: 'development',
      ALLOW_DEMO_SEED: 'false',
    });
    expect(res.status).toBe(0);

    const events = await prisma.event.findMany();
    expect(events).toHaveLength(12);

    const demoUser = await prisma.user.findUnique({ where: { email: 'user@eventsphere.local' } });
    const demoAdmin = await prisma.user.findUnique({ where: { email: 'admin@eventsphere.local' } });
    expect(demoUser?.role).toBe(UserRole.USER);
    expect(demoAdmin?.role).toBe(UserRole.ADMIN);
  });

  it('validates inputs and idempotently bootstraps a production administrator via db:bootstrap-admin', async () => {
    const weakPwRes = runScript('prisma/bootstrap-admin.ts', {
      NODE_ENV: 'production',
      ADMIN_NAME: 'Prod Admin',
      ADMIN_EMAIL: 'prod.admin@example.com',
      ADMIN_PASSWORD: 'short',
    });
    expect(weakPwRes.status).not.toBe(0);
    expect(weakPwRes.stderr + weakPwRes.stdout).toMatch(/at least 12 characters/i);

    const createRes = runScript('prisma/bootstrap-admin.ts', {
      NODE_ENV: 'production',
      ADMIN_NAME: 'Prod Admin',
      ADMIN_EMAIL: '  PROD.ADMIN@example.com ',
      ADMIN_PASSWORD: 'StrongProdPassword!123',
    });
    expect(createRes.status).toBe(0);

    const admin = await prisma.user.findUnique({ where: { email: 'prod.admin@example.com' } });
    expect(admin).not.toBeNull();
    expect(admin?.role).toBe(UserRole.ADMIN);

    // Re-running bootstrap-admin succeeds idempotently without modifying the admin account
    const rerunRes = runScript('prisma/bootstrap-admin.ts', {
      NODE_ENV: 'production',
      ADMIN_NAME: 'Prod Admin',
      ADMIN_EMAIL: 'prod.admin@example.com',
      ADMIN_PASSWORD: 'StrongProdPassword!123',
    });
    expect(rerunRes.status).toBe(0);
    expect(rerunRes.stdout).toMatch(/already exists/i);
  });
});
