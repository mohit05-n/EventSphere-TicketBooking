import { Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError, NotFoundError } from '../errors/AppError';
import { EventRepository } from '../repositories/event.repository';
import { decimalToNumber } from '../utils/money';
import { normalizeEventCode } from '../utils/normalization';
import { runSerializableTransaction } from '../utils/transaction';
import {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from '../validators/event.validator';

function rethrowIfDuplicateEventCode(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    throw new ConflictError('An event with this event code already exists', 'EVENT_CODE_EXISTS');
  }
  throw err;
}

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  totalSeats: number;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export function toEventDto(event: Event): EventDto {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    description: event.description,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime,
    ticketPrice: decimalToNumber(event.ticketPrice),
    seatsAvailable: event.seatsAvailable,
    totalSeats: event.totalSeats,
    imageUrl: event.imageUrl,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

export class EventService {
  constructor(private readonly eventRepository: EventRepository) {}

  async createEvent(input: CreateEventInput): Promise<EventDto> {
    const normalizedCode = normalizeEventCode(input.eventCode);
    const existing = await this.eventRepository.findByCode(normalizedCode);
    if (existing) {
      throw new ConflictError('An event with this event code already exists', 'EVENT_CODE_EXISTS');
    }

    try {
      const created = await this.eventRepository.create({
        eventCode: normalizedCode,
        name: input.name,
        description: input.description,
        venue: input.venue,
        category: input.category,
        dateTime: input.dateTime,
        ticketPrice: new Prisma.Decimal(input.ticketPrice.toFixed(2)),
        totalSeats: input.totalSeats,
        seatsAvailable: input.totalSeats,
        imageUrl: input.imageUrl ?? null,
      });
      return toEventDto(created);
    } catch (err) {
      rethrowIfDuplicateEventCode(err);
    }
  }

  async listUpcomingEvents(): Promise<EventDto[]> {
    const events = await this.eventRepository.findUpcoming(new Date());
    return events.map(toEventDto);
  }

  async getEventById(id: string): Promise<EventDto> {
    const event = await this.eventRepository.findActiveById(id);
    if (!event) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }
    return toEventDto(event);
  }

  async searchUpcomingEvents(query: SearchEventsQuery): Promise<{
    events: EventDto[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const { events, total } = await this.eventRepository.searchUpcoming(query, new Date());
    return {
      events: events.map(toEventDto),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
    };
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
    try {
      const updated = await prisma.$transaction(async (tx) => {
        const existing = await this.eventRepository.lockActiveById(id, tx);
        if (!existing) {
          throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
        }

        let normalizedCode: string | undefined;
        if (input.eventCode !== undefined) {
          normalizedCode = normalizeEventCode(input.eventCode);
          if (normalizedCode !== existing.eventCode) {
            const duplicate = await this.eventRepository.findByCode(normalizedCode, tx);
            if (duplicate && duplicate.id !== id) {
              throw new ConflictError(
                'An event with this event code already exists',
                'EVENT_CODE_EXISTS',
              );
            }
          }
        }

        let nextTotalSeats: number | undefined;
        let nextSeatsAvailable: number | undefined;
        if (input.totalSeats !== undefined) {
          const bookedSeats = existing.totalSeats - existing.seatsAvailable;
          if (input.totalSeats < bookedSeats) {
            throw new ConflictError(
              `Total seats cannot be less than the ${bookedSeats} already booked seats`,
              'CAPACITY_CONFLICT',
            );
          }
          nextTotalSeats = input.totalSeats;
          nextSeatsAvailable = input.totalSeats - bookedSeats;
        }

        return this.eventRepository.updateById(
          id,
          {
            ...(normalizedCode !== undefined ? { eventCode: normalizedCode } : {}),
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.venue !== undefined ? { venue: input.venue } : {}),
            ...(input.category !== undefined ? { category: input.category } : {}),
            ...(input.dateTime !== undefined ? { dateTime: input.dateTime } : {}),
            ...(input.ticketPrice !== undefined
              ? { ticketPrice: new Prisma.Decimal(input.ticketPrice.toFixed(2)) }
              : {}),
            ...(nextTotalSeats !== undefined ? { totalSeats: nextTotalSeats } : {}),
            ...(nextSeatsAvailable !== undefined ? { seatsAvailable: nextSeatsAvailable } : {}),
            ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
          },
          tx,
        );
      });

      return toEventDto(updated);
    } catch (err) {
      rethrowIfDuplicateEventCode(err);
    }
  }

  async deleteEvent(id: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      const existing = await this.eventRepository.lockActiveById(id, tx);
      if (!existing) {
        throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
      }

      const confirmedCount = await this.eventRepository.countConfirmedBookings(id, tx);
      if (confirmedCount > 0) {
        throw new ConflictError(
          'Cannot delete an event that still has confirmed bookings',
          'EVENT_HAS_CONFIRMED_BOOKINGS',
        );
      }

      await this.eventRepository.updateById(id, { deletedAt: new Date() }, tx);
    });
  }

  async addSeats(id: string, seats: number): Promise<EventDto> {
    return runSerializableTransaction(async (tx) => {
      const existing = await this.eventRepository.lockActiveById(id, tx);
      if (!existing) {
        throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
      }

      const updated = await this.eventRepository.updateById(
        id,
        {
          totalSeats: { increment: seats },
          seatsAvailable: { increment: seats },
        },
        tx,
      );

      return toEventDto(updated);
    });
  }
}
