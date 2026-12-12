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
  imageUrl: z.string().trim().url('Invalid image URL').max(500).optional().nullable(),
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
