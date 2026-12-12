import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BookingDialog } from '../src/components/BookingDialog';
import { bookingsApi } from '../src/services/bookingsApi';
import { makeEvent, renderWithProviders } from './testUtils';

describe('BookingDialog', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('updates ticket quantity controls, computes exact INR total, and confirms booking', async () => {
    const user = userEvent.setup();
    const event = makeEvent({
      ticketPrice: 499.99,
      seatsAvailable: 4,
      imageUrl: '/images/events/cloud-engineering-summit.webp',
    });

    const bookSpy = vi.spyOn(bookingsApi, 'book').mockResolvedValueOnce({
      booking: {
        id: 'b1',
        bookingReference: 'BKG-1234ABCD',
        userId: 'u1',
        eventId: event.id,
        tickets: 3,
        pricePerTicket: 499.99,
        totalPrice: 1499.97,
        bookedAt: new Date().toISOString(),
        status: 'CONFIRMED',
        cancelledAt: null,
        eventCodeSnapshot: event.eventCode,
        eventNameSnapshot: event.name,
        eventVenueSnapshot: event.venue,
        eventDateTimeSnapshot: event.dateTime,
      },
      event: { ...event, seatsAvailable: 1 },
    });

    const onClose = vi.fn();
    renderWithProviders(<BookingDialog event={event} onClose={onClose} />);

    expect(
      screen.getByRole('img', { name: /Cloud Engineering Summit \(Technology\)/i }),
    ).toHaveAttribute('src', '/images/events/cloud-engineering-summit.webp');

    const incBtn = screen.getByRole('button', { name: /increase ticket quantity/i });
    const decBtn = screen.getByRole('button', { name: /decrease ticket quantity/i });

    expect(decBtn).toBeDisabled();
    await user.click(incBtn);
    await user.click(incBtn);
    expect(screen.getByTestId('ticket-quantity-value')).toHaveTextContent('3');
    expect(screen.getByTestId('booking-total-price')).toHaveTextContent('1,499.97');

    // Clamp at seatsAvailable (4)
    await user.click(incBtn);
    expect(incBtn).toBeDisabled();
    await user.click(decBtn);
    expect(screen.getByTestId('ticket-quantity-value')).toHaveTextContent('3');

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookSpy).toHaveBeenCalledWith(event.id, 3);
    });
    expect(await screen.findByText(/seats reserved successfully/i)).toBeInTheDocument();
    expect(screen.getByText('BKG-1234ABCD')).toBeInTheDocument();
  });
});
