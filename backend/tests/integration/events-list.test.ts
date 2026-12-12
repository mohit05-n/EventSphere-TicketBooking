import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { checkDatabaseReadiness, prisma } from '../../src/config/prisma';
import { createAuthenticatedUser } from '../helpers/authHelpers';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/testDb';

const app = createApp({ checkDatabaseReadiness });

describe('GET /api/events', () => {
  let userToken: string;

  beforeEach(async () => {
    await resetTestDatabase();
    const user = await createAuthenticatedUser(app);
    userToken = user.token;

    const now = Date.now();
    await prisma.event.createMany({
      data: [
        {
          eventCode: 'EVT-LATER',
          name: 'Later Upcoming Event',
          description: 'Occurs in 10 days',
          venue: 'Venue B',
          category: 'Music',
          dateTime: new Date(now + 10 * 86400_000),
          ticketPrice: '900.00',
          totalSeats: 100,
          seatsAvailable: 50,
        },
        {
          eventCode: 'EVT-SOONER',
          name: 'Sooner Upcoming Event',
          description: 'Occurs in 2 days',
          venue: 'Venue A',
          category: 'Technology',
          dateTime: new Date(now + 2 * 86400_000),
          ticketPrice: '1500.00',
          totalSeats: 100,
          seatsAvailable: 10,
        },
        {
          eventCode: 'EVT-SOLDOUT',
          name: 'Sold Out Upcoming Event',
          description: 'Zero seats remaining',
          venue: 'Venue C',
          category: 'Sports',
          dateTime: new Date(now + 5 * 86400_000),
          ticketPrice: '750.00',
          totalSeats: 80,
          seatsAvailable: 0,
        },
        {
          eventCode: 'EVT-PAST',
          name: 'Past Event',
          description: 'Already finished',
          venue: 'Old Hall',
          category: 'Theatre',
          dateTime: new Date(now - 2 * 86400_000),
          ticketPrice: '400.00',
          totalSeats: 50,
          seatsAvailable: 20,
        },
        {
          eventCode: 'EVT-DELETED',
          name: 'Soft Deleted Upcoming Event',
          description: 'Should not appear',
          venue: 'Hidden Venue',
          category: 'Conference',
          dateTime: new Date(now + 3 * 86400_000),
          ticketPrice: '1200.00',
          totalSeats: 60,
          seatsAvailable: 60,
          deletedAt: new Date(),
        },
      ],
    });
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('requires authentication with 401 when no token is provided', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
  });

  it('returns only upcoming non-deleted events sorted by dateTime ascending, including sold-out ones', async () => {
    const res = await request(app).get('/api/events').set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.events)).toBe(true);
    const codes = res.body.events.map((e: { eventCode: string }) => e.eventCode);
    expect(codes).toEqual(['EVT-SOONER', 'EVT-SOLDOUT', 'EVT-LATER']);
    expect(res.body.events[1].seatsAvailable).toBe(0);
  });
});
