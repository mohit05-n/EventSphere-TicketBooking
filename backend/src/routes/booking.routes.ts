import { Router } from 'express';
import { BookingController } from '../controllers/booking.controller';
import { authenticate } from '../middleware/auth.middleware';
import { BookingRepository } from '../repositories/booking.repository';
import { EventRepository } from '../repositories/event.repository';
import { BookingService } from '../services/booking.service';

export function createBookingRouter(): Router {
  const router = Router();
  const eventRepository = new EventRepository();
  const bookingRepository = new BookingRepository();
  const bookingService = new BookingService(eventRepository, bookingRepository);
  const bookingController = new BookingController(bookingService);

  router.get('/me', authenticate, bookingController.myBookings);
  router.post('/:id/cancel', authenticate, bookingController.cancel);

  return router;
}
