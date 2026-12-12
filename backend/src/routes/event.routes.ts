import { UserRole } from '@prisma/client';
import { Router } from 'express';
import { EventController } from '../controllers/event.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { EventRepository } from '../repositories/event.repository';
import { EventService } from '../services/event.service';

export function createEventRouter(): Router {
  const router = Router();
  const eventRepository = new EventRepository();
  const eventService = new EventService(eventRepository);
  const eventController = new EventController(eventService);

  router.get('/', authenticate, eventController.listUpcoming);
  router.get('/search', authenticate, eventController.search);
  router.post('/', authenticate, requireRole(UserRole.ADMIN), eventController.create);
  router.put('/:id', authenticate, requireRole(UserRole.ADMIN), eventController.update);
  router.delete('/:id', authenticate, requireRole(UserRole.ADMIN), eventController.remove);

  return router;
}
