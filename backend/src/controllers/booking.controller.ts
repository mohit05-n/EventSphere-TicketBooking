import { NextFunction, Request, Response } from 'express';
import { BookingService } from '../services/booking.service';
import { bookTicketsSchema } from '../validators/booking.validator';
import { uuidParamSchema } from '../validators/event.validator';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const eventId = uuidParamSchema.parse(req.params.id);
      const { tickets } = bookTicketsSchema.parse(req.body);
      const result = await this.bookingService.bookTickets(req.user!.id, eventId, tickets);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };
}
