import { describe, expect, it } from 'vitest';
import { createEventSchema, updateEventSchema } from '../../src/validators/event.validator';

const futureIso = new Date(Date.now() + 86_400_000).toISOString();

const validEventInput = {
  eventCode: 'EVT-IMG-01',
  name: 'Photography Summit',
  description: 'Testing image URL validation for EventSphere events.',
  venue: 'India Habitat Centre, New Delhi',
  category: 'Workshops',
  dateTime: futureIso,
  ticketPrice: 999,
  totalSeats: 50,
};

describe('Event imageUrl validation', () => {
  it('accepts local /images/ paths, https URLs, and normalizes empty strings to null', () => {
    const localRes = createEventSchema.parse({
      ...validEventInput,
      imageUrl: '/images/events/cloud-engineering-summit.webp',
    });
    expect(localRes.imageUrl).toBe('/images/events/cloud-engineering-summit.webp');

    const httpsRes = createEventSchema.parse({
      ...validEventInput,
      imageUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819',
    });
    expect(httpsRes.imageUrl).toBe('https://images.unsplash.com/photo-1514525253161-7a46d19cd819');

    const clearedRes = updateEventSchema.parse({ imageUrl: '   ' });
    expect(clearedRes.imageUrl).toBeNull();
  });

  it('rejects traversal paths and non-http protocols', () => {
    expect(() =>
      createEventSchema.parse({
        ...validEventInput,
        imageUrl: '/images/../etc/passwd',
      }),
    ).toThrow();

    expect(() =>
      createEventSchema.parse({
        ...validEventInput,
        imageUrl: 'javascript:alert(1)',
      }),
    ).toThrow();
  });
});
