import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { checkDatabaseReadiness, prisma } from '../../src/config/prisma';
import { BookingRepository } from '../../src/repositories/booking.repository';
import { EventRepository } from '../../src/repositories/event.repository';
import { BookingService } from '../../src/services/booking.service';
import { createAuthenticatedAdmin, createAuthenticatedUser } from '../helpers/authHelpers';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/testDb';

const app = createApp({ checkDatabaseReadiness });

function futureIso(daysAhead = 10): string {
  return new Date(Date.now() + daysAhead * 86400_000).toISOString();
}

describe('Booking concurrency and transaction safety', () => {
  let adminToken: string;

  beforeEach(async () => {
    await resetTestDatabase();
    const admin = await createAuthenticatedAdmin(app);
    adminToken = admin.token;
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('prevents overselling when two users simultaneously request 4 seats out of 5 remaining', async () => {
    const userA = await createAuthenticatedUser(app, 'usera@example.com', 'User A');
    const userB = await createAuthenticatedUser(app, 'userb@example.com', 'User B');

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-CONC-5',
        name: 'High Demand Keynote',
        description: 'Only 5 seats left',
        venue: 'Hall A',
        category: 'Technology',
        dateTime: futureIso(10),
        ticketPrice: 1000,
        totalSeats: 5,
      });
    const eventId = created.body.event.id;

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ tickets: 4 }),
      request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userB.token}`)
        .send({ tickets: 4 }),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([201, 409]);

    const reloadedEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(reloadedEvent!.seatsAvailable).toBe(1);

    const confirmedCount = await prisma.booking.count({
      where: { eventId, status: 'CONFIRMED' },
    });
    expect(confirmedCount).toBe(1);
  });

  it('allows exactly 3 winners when 10 concurrent requests compete for 3 seats', async () => {
    const users = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        createAuthenticatedUser(app, `racer${idx}@example.com`, `Racer ${idx}`),
      ),
    );

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-CONC-10',
        name: 'Scarce Workshop',
        description: 'Only 3 seats',
        venue: 'Lab 1',
        category: 'Workshops',
        dateTime: futureIso(8),
        ticketPrice: 1500,
        totalSeats: 3,
      });
    const eventId = created.body.event.id;

    const responses = await Promise.all(
      users.map((u) =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${u.token}`)
          .send({ tickets: 1 }),
      ),
    );

    const successes = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(successes).toHaveLength(3);
    expect(conflicts).toHaveLength(7);

    const reloadedEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(reloadedEvent!.seatsAvailable).toBe(0);

    const confirmedCount = await prisma.booking.count({
      where: { eventId, status: 'CONFIRMED' },
    });
    expect(confirmedCount).toBe(3);
  });

  it('rolls back seat deduction if booking record creation fails inside the transaction', async () => {
    const user = await createAuthenticatedUser(app, 'rollback@example.com', 'Rollback User');
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-ROLLBACK',
        name: 'Rollback Safety Event',
        description: 'Transaction rollback check',
        venue: 'Hall R',
        category: 'Conference',
        dateTime: futureIso(7),
        ticketPrice: 500,
        totalSeats: 10,
      });
    const eventId = created.body.event.id;

    const failingBookingRepo = {
      create: async () => {
        throw new Error('Simulated persistence failure after seat deduction');
      },
    } as unknown as BookingRepository;

    const bookingService = new BookingService(new EventRepository(), failingBookingRepo);

    await expect(bookingService.bookTickets(user.id, eventId, 4)).rejects.toThrow(
      'Simulated persistence failure',
    );

    const reloadedEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(reloadedEvent!.seatsAvailable).toBe(10);

    const bookingsCount = await prisma.booking.count({ where: { eventId } });
    expect(bookingsCount).toBe(0);
  });
});
