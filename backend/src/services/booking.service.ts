import crypto from 'node:crypto';
import { Booking, BookingStatus } from '@prisma/client';
import { ConflictError, ForbiddenError, NotFoundError } from '../errors/AppError';
import { BookingRepository } from '../repositories/booking.repository';
import { EventRepository } from '../repositories/event.repository';
import { calculateBookingTotal, decimalToNumber } from '../utils/money';
import { runSerializableTransaction } from '../utils/transaction';
import { EventDto, toEventDto } from './event.service';

export interface BookingDto {
  id: string;
  bookingReference: string;
  userId: string;
  eventId: string;
  tickets: number;
  pricePerTicket: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
  cancelledAt: Date | null;
  eventCodeSnapshot: string;
  eventNameSnapshot: string;
  eventVenueSnapshot: string;
  eventDateTimeSnapshot: Date;
}

export interface BookingWithEventDto extends BookingDto {
  event: EventDto;
}

export function toBookingDto(booking: Booking): BookingDto {
  return {
    id: booking.id,
    bookingReference: booking.bookingReference,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    pricePerTicket: decimalToNumber(booking.pricePerTicket),
    totalPrice: decimalToNumber(booking.totalPrice),
    bookedAt: booking.bookedAt,
    status: booking.status,
    cancelledAt: booking.cancelledAt,
    eventCodeSnapshot: booking.eventCodeSnapshot,
    eventNameSnapshot: booking.eventNameSnapshot,
    eventVenueSnapshot: booking.eventVenueSnapshot,
    eventDateTimeSnapshot: booking.eventDateTimeSnapshot,
  };
}

function generateBookingReference(): string {
  return `BKG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export class BookingService {
  constructor(
    private readonly eventRepository: EventRepository,
    private readonly bookingRepository: BookingRepository,
  ) {}

  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number,
  ): Promise<{ booking: BookingDto; event: EventDto }> {
    return runSerializableTransaction(async (tx) => {
      const event = await this.eventRepository.lockActiveById(eventId, tx);
      if (!event) {
        throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
      }

      if (event.dateTime.getTime() <= Date.now()) {
        throw new ConflictError(
          'Cannot book tickets for an event that has already started',
          'EVENT_ALREADY_STARTED',
        );
      }

      // Atomic conditional seat decrement guarded by PostgreSQL row lock & check constraint
      const decrementResult = await tx.event.updateMany({
        where: {
          id: eventId,
          deletedAt: null,
          seatsAvailable: { gte: tickets },
        },
        data: {
          seatsAvailable: { decrement: tickets },
        },
      });

      if (decrementResult.count === 0) {
        throw new ConflictError(
          event.seatsAvailable === 0
            ? 'This event is sold out'
            : `Only ${event.seatsAvailable} seat(s) remaining`,
          'INSUFFICIENT_SEATS',
        );
      }

      const updatedEvent = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
      const totalPrice = calculateBookingTotal(event.ticketPrice, tickets);

      const booking = await this.bookingRepository.create(
        {
          bookingReference: generateBookingReference(),
          userId,
          eventId,
          tickets,
          pricePerTicket: event.ticketPrice,
          totalPrice,
          status: BookingStatus.CONFIRMED,
          eventCodeSnapshot: event.eventCode,
          eventNameSnapshot: event.name,
          eventVenueSnapshot: event.venue,
          eventDateTimeSnapshot: event.dateTime,
        },
        tx,
      );

      return {
        booking: toBookingDto(booking),
        event: toEventDto(updatedEvent),
      };
    });
  }

  async getMyBookings(userId: string): Promise<BookingWithEventDto[]> {
    const bookings = await this.bookingRepository.findByUserIdWithEvent(userId);
    return bookings.map((booking) => ({
      ...toBookingDto(booking),
      event: toEventDto(booking.event),
    }));
  }

  async cancelBooking(
    userId: string,
    bookingId: string,
  ): Promise<{ booking: BookingDto; event: EventDto }> {
    return runSerializableTransaction(async (tx) => {
      const booking = await this.bookingRepository.lockById(bookingId, tx);
      if (!booking) {
        throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings', 'FORBIDDEN');
      }

      if (booking.status === BookingStatus.CANCELLED) {
        throw new ConflictError(
          'This booking has already been cancelled',
          'BOOKING_ALREADY_CANCELLED',
        );
      }

      const event = await tx.event.findUniqueOrThrow({ where: { id: booking.eventId } });
      if (event.dateTime.getTime() <= Date.now()) {
        throw new ConflictError(
          'Cancellation is not permitted after the event has started',
          'EVENT_ALREADY_STARTED',
        );
      }

      const cancelledAt = new Date();
      const updatedBookingCount = await tx.booking.updateMany({
        where: {
          id: bookingId,
          status: BookingStatus.CONFIRMED,
        },
        data: {
          status: BookingStatus.CANCELLED,
          cancelledAt,
        },
      });

      if (updatedBookingCount.count === 0) {
        throw new ConflictError(
          'This booking has already been cancelled',
          'BOOKING_ALREADY_CANCELLED',
        );
      }

      const [updatedBooking, updatedEvent] = await Promise.all([
        tx.booking.findUniqueOrThrow({ where: { id: bookingId } }),
        tx.event.update({
          where: { id: booking.eventId },
          data: {
            seatsAvailable: { increment: booking.tickets },
          },
        }),
      ]);

      return {
        booking: toBookingDto(updatedBooking),
        event: toEventDto(updatedEvent),
      };
    });
  }
}
