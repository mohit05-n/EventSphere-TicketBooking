import { env } from '../../src/config/env';
import { prisma } from '../../src/config/prisma';

export function assertTestDatabase(): void {
  if (env.NODE_ENV !== 'test') {
    throw new Error(`Refusing database reset in non-test environment: ${env.NODE_ENV}`);
  }
  if (!env.DATABASE_URL.includes('test')) {
    throw new Error(`Refusing database reset on non-test DATABASE_URL: ${env.DATABASE_URL}`);
  }
}

export async function resetTestDatabase(): Promise<void> {
  assertTestDatabase();
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE',
  );
}

export async function disconnectTestDatabase(): Promise<void> {
  await prisma.$disconnect();
}
