import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MyBookingsPage } from '../src/pages/MyBookingsPage';
import { bookingsApi } from '../src/services/bookingsApi';
import { makeEvent, renderWithProviders } from './testUtils';

describe('MyBookingsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders bookings and cancels a confirmed booking after confirmation dialog', async () => {
    const user = userEvent.setup();
    const futureEvent = makeEvent();

    vi.spyOn(bookingsApi, 'myBookings').mockResolvedValue({
      bookings: [
        {
          id: 'b1',
          bookingReference: 'BKG-ACTIVE01',
          userId: 'u1',
          eventId: futureEvent.id,
          tickets: 2,
          pricePerTicket: 1500,
          totalPrice: 3000,
          bookedAt: new Date().toISOString(),
          status: 'CONFIRMED',
          cancelledAt: null,
          eventCodeSnapshot: futureEvent.eventCode,
          eventNameSnapshot: futureEvent.name,
          eventVenueSnapshot: futureEvent.venue,
          eventDateTimeSnapshot: futureEvent.dateTime,
          event: futureEvent,
        },
        {
          id: 'b2',
          bookingReference: 'BKG-CANC02',
          userId: 'u1',
          eventId: futureEvent.id,
          tickets: 1,
          pricePerTicket: 1500,
          totalPrice: 1500,
          bookedAt: new Date().toISOString(),
          status: 'CANCELLED',
          cancelledAt: new Date().toISOString(),
          eventCodeSnapshot: futureEvent.eventCode,
          eventNameSnapshot: futureEvent.name,
          eventVenueSnapshot: futureEvent.venue,
          eventDateTimeSnapshot: futureEvent.dateTime,
          event: futureEvent,
        },
      ],
    });

    const cancelSpy = vi.spyOn(bookingsApi, 'cancel').mockResolvedValueOnce({
      booking: {
        id: 'b1',
        bookingReference: 'BKG-ACTIVE01',
        userId: 'u1',
        eventId: futureEvent.id,
        tickets: 2,
        pricePerTicket: 1500,
        totalPrice: 3000,
        bookedAt: new Date().toISOString(),
        status: 'CANCELLED',
        cancelledAt: new Date().toISOString(),
        eventCodeSnapshot: futureEvent.eventCode,
        eventNameSnapshot: futureEvent.name,
        eventVenueSnapshot: futureEvent.venue,
        eventDateTimeSnapshot: futureEvent.dateTime,
      },
      event: futureEvent,
    });

    renderWithProviders(<MyBookingsPage />);

    expect(await screen.findByText('BKG-ACTIVE01')).toBeInTheDocument();
    expect(screen.getByText('BKG-CANC02')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]!);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));
    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith('b1');
    });
  });
});
