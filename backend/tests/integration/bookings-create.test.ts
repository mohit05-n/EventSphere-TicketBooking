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

describe('POST /api/events/:id/book', () => {
  let adminToken: string;
  let userToken: string;
  let userId: string;
  let eventId: string;

  beforeEach(async () => {
    await resetTestDatabase();
    const admin = await createAuthenticatedAdmin(app);
    const user = await createAuthenticatedUser(app);
    adminToken = admin.token;
    userToken = user.token;
    userId = user.id;

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-BOOK-01',
        name: 'Booking Test Conference',
        description: 'Testing ticket reservation business rules',
        venue: 'Main Auditorium',
        category: 'Conference',
        dateTime: futureIso(10),
        ticketPrice: 499.99,
        totalSeats: 10,
      });
    eventId = created.body.event.id;
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('books tickets successfully, decreases available seats, computes exact decimal total, and persists in PostgreSQL', async () => {
    const res = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      userId,
      eventId,
      tickets: 3,
      pricePerTicket: 499.99,
      totalPrice: 1499.97,
      status: 'CONFIRMED',
      eventCodeSnapshot: 'EVT-BOOK-01',
    });
    expect(res.body.booking.bookingReference).toBeTypeOf('string');
    expect(res.body.event.seatsAvailable).toBe(7);

    const dbEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(dbEvent!.seatsAvailable).toBe(7);

    const dbBooking = await prisma.booking.findUnique({
      where: { id: res.body.booking.id },
    });
    expect(dbBooking).not.toBeNull();
    expect(dbBooking!.userId).toBe(userId);
    expect(Number(dbBooking!.totalPrice)).toBe(1499.97);
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).post(`/api/events/${eventId}/book`).send({ tickets: 1 });
    expect(res.status).toBe(401);
  });

  it('rejects zero, negative, decimal, missing, and non-numeric ticket quantities without changing seats', async () => {
    const invalidBodies = [
      { tickets: 0 },
      { tickets: -2 },
      { tickets: 1.5 },
      {},
      { tickets: 'two' },
    ];

    for (const body of invalidBodies) {
      const res = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }

    const dbEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(dbEvent!.seatsAvailable).toBe(10);
  });

  it('rejects booking more tickets than available and sold-out events without changing seats', async () => {
    const tooMany = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 11 });
    expect(tooMany.status).toBe(409);
    expect(tooMany.body.error.code).toBe('INSUFFICIENT_SEATS');

    const dbEventAfterFail = await prisma.event.findUnique({ where: { id: eventId } });
    expect(dbEventAfterFail!.seatsAvailable).toBe(10);

    // Sell out the event
    const sellOut = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 10 });
    expect(sellOut.status).toBe(201);

    const afterSoldOut = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(afterSoldOut.status).toBe(409);
    expect(afterSoldOut.body.error.code).toBe('INSUFFICIENT_SEATS');
  });

  it('rejects booking for past events and events starting exactly at current time', async () => {
    const pastEvent = await prisma.event.create({
      data: {
        eventCode: 'EVT-PAST-BK',
        name: 'Past Booking Event',
        description: 'Already started',
        venue: 'Hall',
        category: 'Music',
        dateTime: new Date(Date.now() - 60_000),
        ticketPrice: '500.00',
        totalSeats: 20,
        seatsAvailable: 20,
      },
    });

    const pastRes = await request(app)
      .post(`/api/events/${pastEvent.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(pastRes.status).toBe(409);
    expect(pastRes.body.error.code).toBe('EVENT_ALREADY_STARTED');

    const exactNowEvent = await prisma.event.create({
      data: {
        eventCode: 'EVT-NOW-BK',
        name: 'Starting Now Event',
        description: 'Starts at current timestamp',
        venue: 'Hall',
        category: 'Music',
        dateTime: new Date(),
        ticketPrice: '500.00',
        totalSeats: 20,
        seatsAvailable: 20,
      },
    });

    const nowRes = await request(app)
      .post(`/api/events/${exactNowEvent.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(nowRes.status).toBe(409);
    expect(nowRes.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });

  it('rejects booking for soft-deleted and nonexistent events with 404', async () => {
    await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    const deletedRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(deletedRes.status).toBe(404);

    const missingRes = await request(app)
      .post('/api/events/00000000-0000-4000-8000-000000000000/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(missingRes.status).toBe(404);
  });

  it('preserves historical booking price after admin updates event ticketPrice', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.totalPrice).toBe(999.98);

    await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 1200 });

    const stored = await prisma.booking.findUnique({ where: { id: bookRes.body.booking.id } });
    expect(Number(stored!.pricePerTicket)).toBe(499.99);
    expect(Number(stored!.totalPrice)).toBe(999.98);
  });
});
