import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { checkDatabaseReadiness, prisma } from '../../src/config/prisma';
import { createAuthenticatedAdmin, createAuthenticatedUser } from '../helpers/authHelpers';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/testDb';

const app = createApp({ checkDatabaseReadiness });

function futureIso(daysAhead = 10): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

describe('POST /api/events', () => {
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    await resetTestDatabase();
    const admin = await createAuthenticatedAdmin(app);
    const user = await createAuthenticatedUser(app);
    adminToken = admin.token;
    userToken = user.token;
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('allows ADMIN to create an event and normalizes eventCode', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: '  evt-summit-01  ',
        name: 'Cloud Engineering Summit',
        description: 'Annual cloud architecture summit',
        venue: 'BIEC Bengaluru',
        category: 'Technology',
        dateTime: futureIso(15),
        ticketPrice: 1499.5,
        totalSeats: 150,
      });

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      eventCode: 'EVT-SUMMIT-01',
      name: 'Cloud Engineering Summit',
      venue: 'BIEC Bengaluru',
      category: 'Technology',
      ticketPrice: 1499.5,
      totalSeats: 150,
      seatsAvailable: 150,
    });
    expect(res.body.event.id).toBeTypeOf('string');
  });

  it('rejects normal USER and unauthenticated requests', async () => {
    const payload = {
      eventCode: 'EVT-NOPE-01',
      name: 'Unauthorized Event',
      description: 'Should not succeed',
      venue: 'Venue',
      category: 'Music',
      dateTime: futureIso(10),
      ticketPrice: 500,
      totalSeats: 50,
    };

    const unauth = await request(app).post('/api/events').send(payload);
    expect(unauth.status).toBe(401);

    const normalUser = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(payload);
    expect(normalUser.status).toBe(403);
  });

  it('rejects missing required fields, invalid ticketPrice, invalid totalSeats, and invalid/past date', async () => {
    const missing = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Incomplete Event' });
    expect(missing.status).toBe(400);
    expect(missing.body.error.code).toBe('VALIDATION_ERROR');

    const negativePrice = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-NEG-PRICE',
        name: 'Negative Price',
        description: 'Invalid price',
        venue: 'Hall A',
        category: 'Technology',
        dateTime: futureIso(5),
        ticketPrice: -100,
        totalSeats: 50,
      });
    expect(negativePrice.status).toBe(400);

    const zeroSeats = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-ZERO-SEATS',
        name: 'Zero Seats',
        description: 'Invalid capacity',
        venue: 'Hall A',
        category: 'Technology',
        dateTime: futureIso(5),
        ticketPrice: 500,
        totalSeats: 0,
      });
    expect(zeroSeats.status).toBe(400);

    const badDate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-BAD-DATE',
        name: 'Bad Date',
        description: 'Invalid date string',
        venue: 'Hall A',
        category: 'Technology',
        dateTime: 'not-a-date',
        ticketPrice: 500,
        totalSeats: 20,
      });
    expect(badDate.status).toBe(400);

    const pastDate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-PAST-DATE',
        name: 'Past Date',
        description: 'Event in the past',
        venue: 'Hall A',
        category: 'Technology',
        dateTime: new Date(Date.now() - 86400_000).toISOString(),
        ticketPrice: 500,
        totalSeats: 20,
      });
    expect(pastDate.status).toBe(400);
  });

  it('rejects duplicate event code (case-insensitive) with 409', async () => {
    const basePayload = {
      eventCode: 'EVT-DUP-01',
      name: 'First Event',
      description: 'Original',
      venue: 'Hall 1',
      category: 'Conference',
      dateTime: futureIso(8),
      ticketPrice: 800,
      totalSeats: 100,
    };

    const first = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(basePayload);
    expect(first.status).toBe(201);

    const dup = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...basePayload, eventCode: 'evt-dup-01', name: 'Duplicate Event' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EVENT_CODE_EXISTS');
  });

  it('allows only one event creation when concurrent requests use duplicate event codes', async () => {
    const payload = {
      eventCode: 'EVT-RACE-01',
      name: 'Concurrent Event',
      description: 'Race condition check',
      venue: 'Main Arena',
      category: 'Music',
      dateTime: futureIso(12),
      ticketPrice: 1200,
      totalSeats: 200,
    };

    const responses = await Promise.all([
      request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send(payload),
      request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send(payload),
      request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send(payload),
    ]);

    const statuses = responses.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409]);

    const count = await prisma.event.count({ where: { eventCode: 'EVT-RACE-01' } });
    expect(count).toBe(1);
  });
});
