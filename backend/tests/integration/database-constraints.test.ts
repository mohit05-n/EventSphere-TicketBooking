import { PrismaClient } from '@prisma/client';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { checkDatabaseReadiness, prisma } from '../../src/config/prisma';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/testDb';

describe('PostgreSQL schema constraints and connectivity', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('connects to the isolated test PostgreSQL database', async () => {
    expect(await checkDatabaseReadiness()).toBe(true);
    expect(prisma as PrismaClient).toBeDefined();
  });

  it('enforces non-negative seats and capacity bounds at database level', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'EVT-DB-CHK',
        name: 'Constraint Check Event',
        description: 'Testing DB constraints',
        venue: 'Test Hall',
        category: 'Technology',
        dateTime: new Date(Date.now() + 86400_000),
        ticketPrice: '500.00',
        totalSeats: 10,
        seatsAvailable: 10,
      },
    });

    await expect(
      prisma.$executeRaw`UPDATE events SET seats_available = -1 WHERE id = ${event.id}::uuid`,
    ).rejects.toThrow();

    await expect(
      prisma.$executeRaw`UPDATE events SET seats_available = 11 WHERE id = ${event.id}::uuid`,
    ).rejects.toThrow();

    await expect(
      prisma.$executeRaw`UPDATE events SET ticket_price = -5 WHERE id = ${event.id}::uuid`,
    ).rejects.toThrow();
  });
});
