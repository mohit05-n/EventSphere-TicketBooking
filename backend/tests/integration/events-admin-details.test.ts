import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { checkDatabaseReadiness, prisma } from '../../src/config/prisma';
import { createAuthenticatedAdmin, createAuthenticatedUser } from '../helpers/authHelpers';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/testDb';

const app = createApp({ checkDatabaseReadiness });

describe('GET /api/events/:id and GET /api/admin/events', () => {
  let adminToken: string;
  let userToken: string;
  let upcomingId: string;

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
        eventCode: 'EVT-DET-01',
        name: 'Detail Summit',
        description: 'Event detail test',
        venue: 'Hall D',
        category: 'Technology',
        dateTime: new Date(Date.now() + 5 * 86400_000).toISOString(),
        ticketPrice: 1100,
        totalSeats: 40,
      });
    upcomingId = created.body.event.id;

    await prisma.event.create({
      data: {
        eventCode: 'EVT-PAST-ADM',
        name: 'Past Admin Event',
        description: 'Visible in admin table',
        venue: 'Old Hall',
        category: 'Music',
        dateTime: new Date(Date.now() - 2 * 86400_000),
        ticketPrice: '500.00',
        totalSeats: 20,
        seatsAvailable: 10,
      },
    });
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('returns active event details by id and 404/400 on missing or invalid id', async () => {
    const res = await request(app)
      .get(`/api/events/${upcomingId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(200);
    expect(res.body.event.eventCode).toBe('EVT-DET-01');

    const badId = await request(app)
      .get('/api/events/not-a-uuid')
      .set('Authorization', `Bearer ${userToken}`);
    expect(badId.status).toBe(400);

    const missing = await request(app)
      .get('/api/events/00000000-0000-4000-8000-000000000000')
      .set('Authorization', `Bearer ${userToken}`);
    expect(missing.status).toBe(404);
  });

  it('allows ADMIN to list all active events with confirmed booking counts and denies USER', async () => {
    await request(app)
      .post(`/api/events/${upcomingId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    const forbidden = await request(app)
      .get('/api/admin/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbidden.status).toBe(403);

    const adminRes = await request(app)
      .get('/api/admin/events')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.events).toHaveLength(2);
    const detail = adminRes.body.events.find(
      (e: { eventCode: string }) => e.eventCode === 'EVT-DET-01',
    );
    expect(detail.confirmedBookingsCount).toBe(1);
    expect(detail.confirmedTicketsCount).toBe(3);
  });
});
