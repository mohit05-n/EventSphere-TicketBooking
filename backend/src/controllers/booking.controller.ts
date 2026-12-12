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

  myBookings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const bookings = await this.bookingService.getMyBookings(req.user!.id);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  };

  cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const bookingId = uuidParamSchema.parse(req.params.id);
      const result = await this.bookingService.cancelBooking(req.user!.id, bookingId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
