import { BookingStatus } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { checkDatabaseReadiness, prisma } from '../../src/config/prisma';
import { createAuthenticatedAdmin, createAuthenticatedUser } from '../helpers/authHelpers';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/testDb';

const app = createApp({ checkDatabaseReadiness });

function futureIso(daysAhead = 15): string {
  return new Date(Date.now() + daysAhead * 86400_000).toISOString();
}

describe('PUT /api/events/:id', () => {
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
        eventCode: 'EVT-UPD-01',
        name: 'Initial Event Name',
        description: 'Initial event description',
        venue: 'Original Hall',
        category: 'Technology',
        dateTime: futureIso(10),
        ticketPrice: 1000,
        totalSeats: 100,
      });
    eventId = created.body.event.id;
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('allows ADMIN to update event details while keeping its own eventCode', async () => {
    const res = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'evt-upd-01',
        name: 'Updated Event Name',
        description: 'Updated detailed description',
        venue: 'Updated Grand Arena',
        category: 'Conference',
        dateTime: futureIso(20),
        ticketPrice: 1250.5,
      });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({
      id: eventId,
      eventCode: 'EVT-UPD-01',
      name: 'Updated Event Name',
      venue: 'Updated Grand Arena',
      category: 'Conference',
      ticketPrice: 1250.5,
      totalSeats: 100,
      seatsAvailable: 100,
    });
  });

  it('denies normal USER and unauthenticated requests', async () => {
    const unauth = await request(app).put(`/api/events/${eventId}`).send({ name: 'Hacker Update' });
    expect(unauth.status).toBe(401);

    const normalUser = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'User Update' });
    expect(normalUser.status).toBe(403);
  });

  it('returns 404 for nonexistent event and 400 for invalid UUID', async () => {
    const notFound = await request(app)
      .put('/api/events/00000000-0000-4000-8000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Missing Event' });
    expect(notFound.status).toBe(404);

    const badId = await request(app)
      .put('/api/events/not-a-uuid')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Invalid ID' });
    expect(badId.status).toBe(400);
  });

  it('rejects duplicate eventCode belonging to another event with 409', async () => {
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-OTHER-02',
        name: 'Another Event',
        description: 'Another description',
        venue: 'Hall 2',
        category: 'Music',
        dateTime: futureIso(12),
        ticketPrice: 500,
        totalSeats: 50,
      });

    const dup = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: 'evt-other-02' });

    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EVENT_CODE_EXISTS');
  });

  it('rejects invalid dates, negative prices, and direct seatsAvailable overwrites', async () => {
    const badPrice = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: -50 });
    expect(badPrice.status).toBe(400);

    const pastDate = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ dateTime: new Date(Date.now() - 3600_000).toISOString() });
    expect(pastDate.status).toBe(400);

    const overwriteSeats = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seatsAvailable: 999 });
    expect(overwriteSeats.status).toBe(400);
  });

  it('preserves existing booking totals and capacity invariants after event price update', async () => {
    // Simulate a confirmed booking of 5 tickets at 1000.00 each
    await prisma.event.update({
      where: { id: eventId },
      data: { seatsAvailable: 95 },
    });
    const booking = await prisma.booking.create({
      data: {
        bookingReference: 'BKG-TEST-001',
        userId,
        eventId,
        tickets: 5,
        pricePerTicket: '1000.00',
        totalPrice: '5000.00',
        status: BookingStatus.CONFIRMED,
        eventCodeSnapshot: 'EVT-UPD-01',
        eventNameSnapshot: 'Initial Event Name',
        eventVenueSnapshot: 'Original Hall',
        eventDateTimeSnapshot: new Date(futureIso(10)),
      },
    });

    // Reject lowering totalSeats below booked count (5)
    const invalidCapacity = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalSeats: 3 });
    expect(invalidCapacity.status).toBe(409);

    // Update ticket price -> must not alter existing booking totalPrice
    const updated = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 1800 });
    expect(updated.status).toBe(200);
    expect(updated.body.event.seatsAvailable).toBe(95);

    const reloadedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(Number(reloadedBooking!.pricePerTicket)).toBe(1000);
    expect(Number(reloadedBooking!.totalPrice)).toBe(5000);
  });
});
