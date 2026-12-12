import { BookingStatus } from '@prisma/client';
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

describe('GET /api/bookings/me', () => {
  let adminToken: string;
  let userAToken: string;
  let userAId: string;
  let userBToken: string;
  let eventId: string;

  beforeEach(async () => {
    await resetTestDatabase();
    const admin = await createAuthenticatedAdmin(app);
    const userA = await createAuthenticatedUser(app, 'usera@example.com', 'User A');
    const userB = await createAuthenticatedUser(app, 'userb@example.com', 'User B');
    adminToken = admin.token;
    userAToken = userA.token;
    userAId = userA.id;
    userBToken = userB.token;

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-ME-01',
        name: 'My Bookings Event',
        description: 'Testing user bookings retrieval',
        venue: 'Grand Hall',
        category: 'Conference',
        dateTime: futureIso(12),
        ticketPrice: 750,
        totalSeats: 100,
      });
    eventId = created.body.event.id;
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/bookings/me');
    expect(res.status).toBe(401);
  });

  it('returns only bookings belonging to the authenticated user, including cancelled bookings and event info', async () => {
    const bookA = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ tickets: 2 });
    expect(bookA.status).toBe(201);

    await prisma.booking.create({
      data: {
        bookingReference: 'BKG-CANCELLED-A',
        userId: userAId,
        eventId,
        tickets: 1,
        pricePerTicket: '750.00',
        totalPrice: '750.00',
        status: BookingStatus.CANCELLED,
        cancelledAt: new Date(),
        eventCodeSnapshot: 'EVT-ME-01',
        eventNameSnapshot: 'My Bookings Event',
        eventVenueSnapshot: 'Grand Hall',
        eventDateTimeSnapshot: new Date(futureIso(12)),
      },
    });

    await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ tickets: 4 });

    const resA = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(resA.status).toBe(200);
    expect(resA.body.bookings).toHaveLength(2);
    expect(resA.body.bookings.every((b: { userId: string }) => b.userId === userAId)).toBe(true);
    expect(resA.body.bookings.map((b: { status: string }) => b.status).sort()).toEqual([
      'CANCELLED',
      'CONFIRMED',
    ]);
    expect(resA.body.bookings[0].event).toMatchObject({
      id: eventId,
      eventCode: 'EVT-ME-01',
      name: 'My Bookings Event',
      venue: 'Grand Hall',
    });

    const resB = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userBToken}`);
    expect(resB.status).toBe(200);
    expect(resB.body.bookings).toHaveLength(1);
    expect(resB.body.bookings[0].tickets).toBe(4);
  });
});
