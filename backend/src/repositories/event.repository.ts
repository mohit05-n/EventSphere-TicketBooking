import { Event, Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../config/prisma';

export type PrismaTx = Prisma.TransactionClient | PrismaClient;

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
  async findByCode(eventCode: string, db: PrismaTx = prisma): Promise<Event | null> {
    return db.event.findUnique({ where: { eventCode } });
  }

  async findActiveById(id: string, db: PrismaTx = prisma): Promise<Event | null> {
    return db.event.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    });
  }

  async lockActiveById(id: string, tx: Prisma.TransactionClient): Promise<Event | null> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM events WHERE id = ${id}::uuid AND deleted_at IS NULL FOR UPDATE
    `;
    if (rows.length === 0) {
      return null;
    }
    return tx.event.findUnique({ where: { id } });
  }

  async create(data: CreateEventRecordData, db: PrismaTx = prisma): Promise<Event> {
    return db.event.create({ data });
  }

  async updateById(
    id: string,
    data: Prisma.EventUpdateInput,
    db: PrismaTx = prisma,
  ): Promise<Event> {
    return db.event.update({
      where: { id },
      data,
    });
  }

  async countConfirmedBookings(eventId: string, db: PrismaTx = prisma): Promise<number> {
    return db.booking.count({
      where: {
        eventId,
        status: 'CONFIRMED',
      },
    });
  }

  async searchUpcoming(
    filters: {
      name?: string;
      venue?: string;
      category?: string;
      startDate?: Date;
      endDate?: Date;
      minPrice?: number;
      maxPrice?: number;
      page: number;
      limit: number;
    },
    now: Date,
  ): Promise<{ events: Event[]; total: number }> {
    const lowerBoundDate =
      filters.startDate && filters.startDate.getTime() > now.getTime() ? filters.startDate : now;

    const dateFilter: Prisma.DateTimeFilter = {
      ...(filters.startDate && filters.startDate.getTime() > now.getTime()
        ? { gte: lowerBoundDate }
        : { gt: now }),
      ...(filters.endDate ? { lte: filters.endDate } : {}),
    };

    const priceFilter: Prisma.DecimalFilter | undefined =
      filters.minPrice !== undefined || filters.maxPrice !== undefined
        ? {
            ...(filters.minPrice !== undefined
              ? { gte: new Prisma.Decimal(filters.minPrice.toFixed(2)) }
              : {}),
            ...(filters.maxPrice !== undefined
              ? { lte: new Prisma.Decimal(filters.maxPrice.toFixed(2)) }
              : {}),
          }
        : undefined;

    const where: Prisma.EventWhereInput = {
      deletedAt: null,
      dateTime: dateFilter,
      ...(filters.name ? { name: { contains: filters.name, mode: 'insensitive' } } : {}),
      ...(filters.venue ? { venue: { contains: filters.venue, mode: 'insensitive' } } : {}),
      ...(filters.category && filters.category.toLowerCase() !== 'all'
        ? { category: { equals: filters.category, mode: 'insensitive' } }
        : {}),
      ...(priceFilter ? { ticketPrice: priceFilter } : {}),
    };

    const skip = (filters.page - 1) * filters.limit;

    const [events, total] = await Promise.all([
      prisma.event.findMany({
        where,
        orderBy: { dateTime: 'asc' },
        skip,
        take: filters.limit,
      }),
      prisma.event.count({ where }),
    ]);

    return { events, total };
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
