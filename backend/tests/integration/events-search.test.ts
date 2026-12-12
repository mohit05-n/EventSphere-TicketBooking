import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { checkDatabaseReadiness, prisma } from '../../src/config/prisma';
import { createAuthenticatedUser } from '../helpers/authHelpers';
import { disconnectTestDatabase, resetTestDatabase } from '../helpers/testDb';

const app = createApp({ checkDatabaseReadiness });

describe('GET /api/events/search', () => {
  let userToken: string;
  let day5Iso: string;
  let day15Iso: string;

  beforeEach(async () => {
    await resetTestDatabase();
    const user = await createAuthenticatedUser(app);
    userToken = user.token;

    const now = Date.now();
    day5Iso = new Date(now + 5 * 86400_000).toISOString();
    const day10 = new Date(now + 10 * 86400_000);
    day15Iso = new Date(now + 15 * 86400_000).toISOString();

    await prisma.event.createMany({
      data: [
        {
          eventCode: 'EVT-SRCH-1',
          name: 'Cloud Engineering Summit',
          description: 'Cloud & Kubernetes',
          venue: 'Bengaluru Convention Center',
          category: 'Technology',
          dateTime: new Date(now + 6 * 86400_000),
          ticketPrice: '2500.00',
          totalSeats: 200,
          seatsAvailable: 100,
        },
        {
          eventCode: 'EVT-SRCH-2',
          name: 'Indie Rock Music Night',
          description: 'Live concert',
          venue: 'Mumbai Amphitheatre',
          category: 'Music',
          dateTime: day10,
          ticketPrice: '1200.00',
          totalSeats: 300,
          seatsAvailable: 50,
        },
        {
          eventCode: 'EVT-SRCH-3',
          name: 'TypeScript Workshop',
          description: 'Hands-on TS',
          venue: 'Bengaluru Tech Hub',
          category: 'Workshops',
          dateTime: new Date(now + 20 * 86400_000),
          ticketPrice: '800.00',
          totalSeats: 60,
          seatsAvailable: 15,
        },
        {
          eventCode: 'EVT-SRCH-PAST',
          name: 'Cloud Past Event',
          description: 'Already passed',
          venue: 'Bengaluru Past Hall',
          category: 'Technology',
          dateTime: new Date(now - 3 * 86400_000),
          ticketPrice: '1000.00',
          totalSeats: 50,
          seatsAvailable: 20,
        },
        {
          eventCode: 'EVT-SRCH-DEL',
          name: 'Cloud Deleted Event',
          description: 'Soft deleted',
          venue: 'Bengaluru Deleted Hall',
          category: 'Technology',
          dateTime: new Date(now + 7 * 86400_000),
          ticketPrice: '1500.00',
          totalSeats: 50,
          seatsAvailable: 20,
          deletedAt: new Date(),
        },
      ],
    });
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('searches by name and venue case-insensitively and excludes past and deleted events', async () => {
    const byName = await request(app)
      .get('/api/events/search')
      .query({ name: 'cloud' })
      .set('Authorization', `Bearer ${userToken}`);

    expect(byName.status).toBe(200);
    expect(byName.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'EVT-SRCH-1',
    ]);

    const byVenue = await request(app)
      .get('/api/events/search')
      .query({ venue: 'bengaluru' })
      .set('Authorization', `Bearer ${userToken}`);

    expect(byVenue.status).toBe(200);
    expect(byVenue.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'EVT-SRCH-1',
      'EVT-SRCH-3',
    ]);
  });

  it('filters by category, date range, price range, and combined filters', async () => {
    const byCategory = await request(app)
      .get('/api/events/search')
      .query({ category: 'music' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byCategory.status).toBe(200);
    expect(byCategory.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'EVT-SRCH-2',
    ]);

    const byDateRange = await request(app)
      .get('/api/events/search')
      .query({ startDate: day5Iso, endDate: day15Iso })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byDateRange.status).toBe(200);
    expect(byDateRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'EVT-SRCH-1',
      'EVT-SRCH-2',
    ]);

    const byPriceRange = await request(app)
      .get('/api/events/search')
      .query({ minPrice: '1000', maxPrice: '2000' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(byPriceRange.status).toBe(200);
    expect(byPriceRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'EVT-SRCH-2',
    ]);

    const combined = await request(app)
      .get('/api/events/search')
      .query({ venue: 'bengaluru', category: 'Workshops', maxPrice: '1000' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(combined.status).toBe(200);
    expect(combined.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'EVT-SRCH-3',
    ]);
  });

  it('returns empty results and supports pagination metadata', async () => {
    const empty = await request(app)
      .get('/api/events/search')
      .query({ name: 'nonexistent-keyword-xyz' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(empty.status).toBe(200);
    expect(empty.body.events).toEqual([]);
    expect(empty.body.pagination).toMatchObject({
      page: 1,
      total: 0,
      totalPages: 0,
    });

    const page1 = await request(app)
      .get('/api/events/search')
      .query({ page: '1', limit: '2' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(page1.status).toBe(200);
    expect(page1.body.events).toHaveLength(2);
    expect(page1.body.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    const page2 = await request(app)
      .get('/api/events/search')
      .query({ page: '2', limit: '2' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(page2.status).toBe(200);
    expect(page2.body.events).toHaveLength(1);
    expect(page2.body.events[0].eventCode).toBe('EVT-SRCH-3');
  });

  it('rejects invalid dates, reversed date ranges, negative prices, and invalid price ranges with 400', async () => {
    const badDate = await request(app)
      .get('/api/events/search')
      .query({ startDate: 'invalid-date' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(badDate.status).toBe(400);

    const reversedDates = await request(app)
      .get('/api/events/search')
      .query({ startDate: day15Iso, endDate: day5Iso })
      .set('Authorization', `Bearer ${userToken}`);
    expect(reversedDates.status).toBe(400);

    const negativePrice = await request(app)
      .get('/api/events/search')
      .query({ minPrice: '-10' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(negativePrice.status).toBe(400);

    const reversedPrice = await request(app)
      .get('/api/events/search')
      .query({ minPrice: '2000', maxPrice: '500' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(reversedPrice.status).toBe(400);
  });
});
