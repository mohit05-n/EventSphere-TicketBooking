import { Booking, BookingStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { PrismaTx } from './event.repository';

export interface CreateBookingRecordData {
  bookingReference: string;
  userId: string;
  eventId: string;
  tickets: number;
  pricePerTicket: Prisma.Decimal;
  totalPrice: Prisma.Decimal;
  status: BookingStatus;
  eventCodeSnapshot: string;
  eventNameSnapshot: string;
  eventVenueSnapshot: string;
  eventDateTimeSnapshot: Date;
}

export class BookingRepository {
  async create(data: CreateBookingRecordData, db: PrismaTx = prisma): Promise<Booking> {
    return db.booking.create({ data });
  }

  async findByUserIdWithEvent(userId: string) {
    return prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  }
}
