import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { checkDatabaseReadiness, prisma } from '../../src/config/prisma';
import { createAuthenticatedAdmin, createAuthenticatedUser } from '../helpers/authHelpers';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/testDb';

const app = createApp({ checkDatabaseReadiness });

function futureIso(daysAhead = 10): string {
  return new Date(Date.now() + daysAhead * 86400_000).toISOString();
}

describe('POST /api/events/:id/add-seats', () => {
  let adminToken: string;
  let userToken: string;
  let eventId: string;

  beforeEach(async () => {
    await resetTestDatabase();
    const admin = await createAuthenticatedAdmin(app);
    const user = await createAuthenticatedUser(app);
    adminToken = admin.token;
    userToken = user.token;

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-SEATS-01',
        name: 'Expandable Venue Event',
        description: 'Testing seat capacity additions',
        venue: 'Expandable Hall',
        category: 'Conference',
        dateTime: futureIso(10),
        ticketPrice: 900,
        totalSeats: 20,
      });
    eventId = created.body.event.id;
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('allows ADMIN to add seats and increases both totalSeats and seatsAvailable', async () => {
    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 5 });

    const res = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.event.totalSeats).toBe(70);
    expect(res.body.event.seatsAvailable).toBe(65);
  });

  it('denies normal USER and unauthenticated requests', async () => {
    const unauth = await request(app).post(`/api/events/${eventId}/add-seats`).send({ seats: 10 });
    expect(unauth.status).toBe(401);

    const normalUser = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 10 });
    expect(normalUser.status).toBe(403);
  });

  it('rejects zero, negative, fractional, missing, and nonexistent event requests', async () => {
    for (const payload of [{ seats: 0 }, { seats: -5 }, { seats: 2.5 }, {}]) {
      const res = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);
      expect(res.status).toBe(400);
    }

    const missing = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000000/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(missing.status).toBe(404);
  });

  it('preserves exact capacity across concurrent seat additions', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/events/${eventId}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: 10 }),
      ),
    );

    expect(results.every((r) => r.status === 200)).toBe(true);

    const dbEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(dbEvent!.totalSeats).toBe(70);
    expect(dbEvent!.seatsAvailable).toBe(70);
  });

  it('maintains valid seat counts under concurrent booking, cancellation, and capacity additions', async () => {
    const initialBooking = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });

    const bookingId = initialBooking.body.booking.id;

    const ops = await Promise.all([
      request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 }),
      request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 }),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`),
      request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 15 }),
    ]);

    expect(ops.every((r) => r.status === 200 || r.status === 201)).toBe(true);

    const dbEvent = await prisma.event.findUnique({ where: { id: eventId } });
    const confirmedAgg = await prisma.booking.aggregate({
      where: { eventId, status: 'CONFIRMED' },
      _sum: { tickets: true },
    });
    const confirmedTickets = confirmedAgg._sum.tickets ?? 0;

    expect(dbEvent!.totalSeats).toBe(35);
    expect(confirmedTickets).toBe(5);
    expect(dbEvent!.seatsAvailable).toBe(dbEvent!.totalSeats - confirmedTickets);
  });
});
