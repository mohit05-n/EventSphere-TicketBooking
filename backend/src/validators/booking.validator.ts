import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({
      required_error: 'Ticket quantity is required',
      invalid_type_error: 'Ticket quantity must be a whole number',
    })
    .int('Ticket quantity must be a whole number')
    .positive('Ticket quantity must be at least 1')
    .max(50, 'Cannot book more than 50 tickets in a single reservation'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
