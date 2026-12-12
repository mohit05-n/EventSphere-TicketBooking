import { UserRole } from '@prisma/client';
import { Router } from 'express';
import { BookingController } from '../controllers/booking.controller';
import { EventController } from '../controllers/event.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { BookingRepository } from '../repositories/booking.repository';
import { EventRepository } from '../repositories/event.repository';
import { BookingService } from '../services/booking.service';
import { EventService } from '../services/event.service';

export function createEventRouter(): Router {
  const router = Router();
  const eventRepository = new EventRepository();
  const bookingRepository = new BookingRepository();
  const eventService = new EventService(eventRepository);
  const bookingService = new BookingService(eventRepository, bookingRepository);
  const eventController = new EventController(eventService);
  const bookingController = new BookingController(bookingService);

  router.get('/', authenticate, eventController.listUpcoming);
  router.get('/search', authenticate, eventController.search);
  router.get('/:id', authenticate, eventController.getById);
  router.post('/', authenticate, requireRole(UserRole.ADMIN), eventController.create);
  router.put('/:id', authenticate, requireRole(UserRole.ADMIN), eventController.update);
  router.delete('/:id', authenticate, requireRole(UserRole.ADMIN), eventController.remove);
  router.post(
    '/:id/add-seats',
    authenticate,
    requireRole(UserRole.ADMIN),
    eventController.addSeats,
  );
  router.post('/:id/book', authenticate, bookingController.book);

  return router;
}
