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

describe('POST /api/bookings/:id/cancel', () => {
  let adminToken: string;
  let ownerToken: string;
  let otherUserToken: string;
  let eventId: string;
  let bookingId: string;

  beforeEach(async () => {
    await resetTestDatabase();
    const admin = await createAuthenticatedAdmin(app);
    const owner = await createAuthenticatedUser(app, 'owner@example.com', 'Owner User');
    const other = await createAuthenticatedUser(app, 'other@example.com', 'Other User');
    adminToken = admin.token;
    ownerToken = owner.token;
    otherUserToken = other.token;

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-CANC-01',
        name: 'Cancellable Event',
        description: 'Testing atomic cancellation',
        venue: 'City Hall',
        category: 'Music',
        dateTime: futureIso(10),
        ticketPrice: 600,
        totalSeats: 20,
      });
    eventId = created.body.event.id;

    const booked = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 4 });
    bookingId = booked.body.booking.id;
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('allows booking owner to cancel, restores available seats, and sets CANCELLED status', async () => {
    const res = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.booking.status).toBe('CANCELLED');
    expect(res.body.booking.cancelledAt).not.toBeNull();
    expect(res.body.event.seatsAvailable).toBe(20);

    const dbEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(dbEvent!.seatsAvailable).toBe(20);
  });

  it('prevents other users from cancelling a booking with 403 and leaves database unchanged', async () => {
    const res = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${otherUserToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');

    const dbEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(dbEvent!.seatsAvailable).toBe(16);

    const dbBooking = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(dbBooking!.status).toBe('CONFIRMED');
  });

  it('rejects cancellation after or exactly at event start time without modifying seats', async () => {
    // Move event dateTime to past
    await prisma.event.update({
      where: { id: eventId },
      data: { dateTime: new Date(Date.now() - 10_000) },
    });

    const afterStart = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(afterStart.status).toBe(409);
    expect(afterStart.body.error.code).toBe('EVENT_ALREADY_STARTED');

    // Exactly at start time
    await prisma.event.update({
      where: { id: eventId },
      data: { dateTime: new Date() },
    });

    const atStart = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(atStart.status).toBe(409);
    expect(atStart.body.error.code).toBe('EVENT_ALREADY_STARTED');

    const dbEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(dbEvent!.seatsAvailable).toBe(16);
  });

  it('rejects second cancellation and returns 404/400 for nonexistent or invalid booking id', async () => {
    const first = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(first.status).toBe(200);

    const second = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');

    const missing = await request(app)
      .post('/api/bookings/00000000-0000-4000-8000-000000000000/cancel')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(missing.status).toBe(404);

    const badUuid = await request(app)
      .post('/api/bookings/not-a-uuid/cancel')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(badUuid.status).toBe(400);
  });

  it('prevents double seat restoration under simultaneous cancellation requests', async () => {
    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const dbEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(dbEvent!.seatsAvailable).toBe(20);
  });
});
