import { BookingStatus, UserRole } from '@prisma/client';
import { NextFunction, Request, Response, Router } from 'express';
import { prisma } from '../config/prisma';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { toEventDto } from '../services/event.service';

export function createAdminRouter(): Router {
  const router = Router();

  router.use(authenticate, requireRole(UserRole.ADMIN));

  router.get('/events', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const events = await prisma.event.findMany({
        where: { deletedAt: null },
        orderBy: { dateTime: 'asc' },
        include: {
          bookings: {
            where: { status: BookingStatus.CONFIRMED },
            select: { tickets: true },
          },
        },
      });

      res.status(200).json({
        events: events.map((event) => ({
          ...toEventDto(event),
          confirmedBookingsCount: event.bookings.length,
          confirmedTicketsCount: event.bookings.reduce((sum, b) => sum + b.tickets, 0),
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/summary', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const now = new Date();
      const [upcomingEventsList, confirmedBookingsAgg] = await Promise.all([
        prisma.event.findMany({
          where: {
            deletedAt: null,
            dateTime: { gt: now },
          },
          select: {
            seatsAvailable: true,
            totalSeats: true,
          },
        }),
        prisma.booking.aggregate({
          where: { status: BookingStatus.CONFIRMED },
          _count: { id: true },
          _sum: { tickets: true },
        }),
      ]);

      const upcomingEvents = upcomingEventsList.length;
      const availableSeats = upcomingEventsList.reduce((acc, e) => acc + e.seatsAvailable, 0);
      const totalCapacity = upcomingEventsList.reduce((acc, e) => acc + e.totalSeats, 0);
      const soldOutEvents = upcomingEventsList.filter((e) => e.seatsAvailable === 0).length;

      res.status(200).json({
        upcomingEvents,
        availableSeats,
        totalCapacity,
        soldOutEvents,
        confirmedBookings: confirmedBookingsAgg._count.id,
        totalTicketsReserved: confirmedBookingsAgg._sum.tickets ?? 0,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
