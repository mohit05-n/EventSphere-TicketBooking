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

describe('DELETE /api/events/:id', () => {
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
        eventCode: 'EVT-DEL-01',
        name: 'Deletable Event',
        description: 'Event for soft deletion tests',
        venue: 'Test Venue',
        category: 'Technology',
        dateTime: futureIso(10),
        ticketPrice: 950,
        totalSeats: 60,
      });
    eventId = created.body.event.id;
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('denies normal USER and unauthenticated requests', async () => {
    const unauth = await request(app).delete(`/api/events/${eventId}`);
    expect(unauth.status).toBe(401);

    const normalUser = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(normalUser.status).toBe(403);
  });

  it('returns 404 for nonexistent event and 400 for invalid UUID', async () => {
    const notFound = await request(app)
      .delete('/api/events/00000000-0000-4000-8000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(notFound.status).toBe(404);

    const badId = await request(app)
      .delete('/api/events/bad-uuid')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badId.status).toBe(400);
  });

  it('rejects deletion with 409 when event still has confirmed bookings', async () => {
    await prisma.booking.create({
      data: {
        bookingReference: 'BKG-DEL-CONF',
        userId,
        eventId,
        tickets: 2,
        pricePerTicket: '950.00',
        totalPrice: '1900.00',
        status: BookingStatus.CONFIRMED,
        eventCodeSnapshot: 'EVT-DEL-01',
        eventNameSnapshot: 'Deletable Event',
        eventVenueSnapshot: 'Test Venue',
        eventDateTimeSnapshot: new Date(futureIso(10)),
      },
    });

    const res = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_HAS_CONFIRMED_BOOKINGS');

    const event = await prisma.event.findUnique({ where: { id: eventId } });
    expect(event!.deletedAt).toBeNull();
  });

  it('soft-deletes event with no confirmed bookings, excludes it from listings, and preserves cancelled booking history', async () => {
    const cancelledBooking = await prisma.booking.create({
      data: {
        bookingReference: 'BKG-DEL-CANC',
        userId,
        eventId,
        tickets: 1,
        pricePerTicket: '950.00',
        totalPrice: '950.00',
        status: BookingStatus.CANCELLED,
        cancelledAt: new Date(),
        eventCodeSnapshot: 'EVT-DEL-01',
        eventNameSnapshot: 'Deletable Event',
        eventVenueSnapshot: 'Test Venue',
        eventDateTimeSnapshot: new Date(futureIso(10)),
      },
    });

    const res = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.deleted).toBe(true);

    const deletedEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(deletedEvent!.deletedAt).not.toBeNull();

    // Preserves historical booking record
    const preservedBooking = await prisma.booking.findUnique({
      where: { id: cancelledBooking.id },
    });
    expect(preservedBooking).not.toBeNull();

    // Excluded from upcoming events listing
    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.events).toHaveLength(0);

    // Deleting again returns 404
    const secondDelete = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(secondDelete.status).toBe(404);
  });
});
