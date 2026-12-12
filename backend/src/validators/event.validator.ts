import { z } from 'zod';

const futureDateSchema = z
  .string({ required_error: 'Event date and time is required' })
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Invalid event date and time format',
  })
  .transform((val) => new Date(val))
  .refine((date) => date.getTime() > Date.now(), {
    message: 'Event date and time must be in the future',
  });

const ticketPriceSchema = z
  .number({
    required_error: 'Ticket price is required',
    invalid_type_error: 'Ticket price must be a number',
  })
  .finite('Ticket price must be finite')
  .min(0, 'Ticket price cannot be negative')
  .refine(
    (val) =>
      Number.isInteger(Math.round(val * 100)) && Math.abs(val * 100 - Math.round(val * 100)) < 1e-6,
    {
      message: 'Ticket price can have at most two decimal places',
    },
  );

const imageUrlSchema = z
  .union([z.string().trim().max(500), z.null()])
  .optional()
  .transform((val) => (val === '' ? null : val))
  .refine(
    (val) => {
      if (val === undefined || val === null) {
        return true;
      }
      if (val.startsWith('/images/')) {
        return !val.includes('..') && /^\/images\/[A-Za-z0-9/_.-]+$/.test(val);
      }
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'Image URL must be an https/http URL or local /images/... asset path' },
  );

export const createEventSchema = z.object({
  eventCode: z
    .string({ required_error: 'Event code is required' })
    .trim()
    .min(2, 'Event code must be at least 2 characters')
    .max(64, 'Event code cannot exceed 64 characters')
    .regex(
      /^[A-Za-z0-9_-]+$/,
      'Event code may only contain letters, numbers, hyphens, and underscores',
    ),
  name: z
    .string({ required_error: 'Event name is required' })
    .trim()
    .min(2, 'Event name must be at least 2 characters')
    .max(200, 'Event name cannot exceed 200 characters'),
  description: z
    .string({ required_error: 'Description is required' })
    .trim()
    .min(5, 'Description must be at least 5 characters')
    .max(5000, 'Description cannot exceed 5000 characters'),
  venue: z
    .string({ required_error: 'Venue is required' })
    .trim()
    .min(2, 'Venue must be at least 2 characters')
    .max(200, 'Venue cannot exceed 200 characters'),
  category: z
    .string({ required_error: 'Category is required' })
    .trim()
    .min(2, 'Category must be at least 2 characters')
    .max(80, 'Category cannot exceed 80 characters'),
  dateTime: futureDateSchema,
  ticketPrice: ticketPriceSchema,
  totalSeats: z
    .number({
      required_error: 'Total seats is required',
      invalid_type_error: 'Total seats must be a number',
    })
    .int('Total seats must be a whole number')
    .positive('Total seats must be greater than zero')
    .max(100000, 'Total seats cannot exceed 100,000'),
  imageUrl: imageUrlSchema,
});

export type CreateEventInput = z.infer<typeof createEventSchema>;

export const uuidParamSchema = z.string().uuid('Invalid event ID format');

export const updateEventSchema = createEventSchema
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update the event',
  });

export type UpdateEventInput = z.infer<typeof updateEventSchema>;

const optionalTrimmedString = z
  .string()
  .trim()
  .transform((v) => (v.length === 0 ? undefined : v))
  .optional();

const optionalQueryDate = (endOfDayIfDateOnly = false) =>
  z
    .string()
    .trim()
    .transform((v) => (v.length === 0 ? undefined : v))
    .optional()
    .refine((v) => v === undefined || !Number.isNaN(Date.parse(v)), {
      message: 'Invalid date filter format',
    })
    .transform((v) => {
      if (v === undefined) return undefined;
      if (endOfDayIfDateOnly && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
        return new Date(`${v}T23:59:59.999Z`);
      }
      return new Date(v);
    });

const optionalNonNegativePrice = z
  .union([z.string().trim(), z.number()])
  .transform((v) => (v === '' ? undefined : v))
  .optional()
  .refine((v) => v === undefined || (!Number.isNaN(Number(v)) && Number.isFinite(Number(v))), {
    message: 'Price filter must be a valid number',
  })
  .transform((v) => (v === undefined ? undefined : Number(v)))
  .refine((v) => v === undefined || v >= 0, {
    message: 'Price filter cannot be negative',
  });

export const searchEventsQuerySchema = z
  .object({
    name: optionalTrimmedString,
    venue: optionalTrimmedString,
    category: optionalTrimmedString,
    startDate: optionalQueryDate(false),
    endDate: optionalQueryDate(true),
    minPrice: optionalNonNegativePrice,
    maxPrice: optionalNonNegativePrice,
    page: z.coerce.number().int().positive('Page must be a positive integer').default(1),
    limit: z.coerce
      .number()
      .int()
      .positive('Limit must be a positive integer')
      .max(100, 'Limit cannot exceed 100')
      .default(12),
  })
  .refine((q) => !q.startDate || !q.endDate || q.startDate.getTime() <= q.endDate.getTime(), {
    message: 'startDate must be earlier than or equal to endDate',
    path: ['startDate'],
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: 'minPrice cannot be greater than maxPrice',
    path: ['minPrice'],
  });

export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;

export const addSeatsSchema = z.object({
  seats: z
    .number({
      required_error: 'Seats count is required',
      invalid_type_error: 'Seats count must be a whole number',
    })
    .int('Seats count must be a whole number')
    .positive('Seats count must be greater than zero')
    .max(100000, 'Cannot add more than 100,000 seats at once'),
});

export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
