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
