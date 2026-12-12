import { NextFunction, Request, Response } from 'express';
import { EventService } from '../services/event.service';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
  uuidParamSchema,
} from '../validators/event.validator';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = createEventSchema.parse(req.body);
      const event = await this.eventService.createEvent(input);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  };

  listUpcoming = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const events = await this.eventService.listUpcomingEvents();
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  };

  getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = uuidParamSchema.parse(req.params.id);
      const event = await this.eventService.getEventById(id);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = searchEventsQuerySchema.parse(req.query);
      const result = await this.eventService.searchUpcomingEvents(query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = uuidParamSchema.parse(req.params.id);
      const input = updateEventSchema.parse(req.body);
      const event = await this.eventService.updateEvent(id, input);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = uuidParamSchema.parse(req.params.id);
      await this.eventService.deleteEvent(id);
      res.status(200).json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  };

  addSeats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = uuidParamSchema.parse(req.params.id);
      const { seats } = addSeatsSchema.parse(req.body);
      const event = await this.eventService.addSeats(id, seats);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };
}
