import { Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface CreateEventRecordData {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: Prisma.Decimal;
  totalSeats: number;
  seatsAvailable: number;
  imageUrl?: string | null;
}

export class EventRepository {
  async findByCode(eventCode: string): Promise<Event | null> {
    return prisma.event.findUnique({ where: { eventCode } });
  }

  async findActiveById(id: string): Promise<Event | null> {
    return prisma.event.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    });
  }

  async create(data: CreateEventRecordData): Promise<Event> {
    return prisma.event.create({ data });
  }

  async updateById(id: string, data: Prisma.EventUpdateInput): Promise<Event> {
    return prisma.event.update({
      where: { id },
      data,
    });
  }

  async findUpcoming(now: Date): Promise<Event[]> {
    return prisma.event.findMany({
      where: {
        deletedAt: null,
        dateTime: { gt: now },
      },
      orderBy: { dateTime: 'asc' },
    });
  }
}
