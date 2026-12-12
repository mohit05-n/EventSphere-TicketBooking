import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminCreateEventPage } from '../src/pages/AdminCreateEventPage';
import { AdminEventsPage } from '../src/pages/AdminEventsPage';
import { adminApi } from '../src/services/adminApi';
import { eventsApi } from '../src/services/eventsApi';
import { makeEvent, renderWithProviders } from './testUtils';

describe('Admin event management and creation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists events in admin table and supports adding seats and deleting', async () => {
    const user = userEvent.setup();
    const evt = makeEvent({ id: 'e-adm-1', name: 'Admin Managed Summit', seatsAvailable: 20 });

    vi.spyOn(adminApi, 'events').mockResolvedValue({
      events: [{ ...evt, confirmedBookingsCount: 0, confirmedTicketsCount: 0 }],
    });
    const addSeatsSpy = vi.spyOn(eventsApi, 'addSeats').mockResolvedValueOnce({
      event: {
        ...evt,
        totalSeats: 125,
        seatsAvailable: 45,
      },
    });
    const deleteSpy = vi.spyOn(eventsApi, 'remove').mockResolvedValueOnce({
      deleted: true,
      id: evt.id,
    });

    renderWithProviders(<AdminEventsPage />);
    expect(await screen.findByText('Admin Managed Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add seats to admin managed summit/i }));
    await user.click(screen.getByRole('button', { name: /^add seats$/i }));
    await waitFor(() => {
      expect(addSeatsSpy).toHaveBeenCalledWith('e-adm-1', 25);
    });

    await user.click(screen.getByRole('button', { name: /delete admin managed summit/i }));
    await user.click(screen.getByRole('button', { name: /^delete event$/i }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('e-adm-1');
    });
  });

  it('validates create event form fields before submission', async () => {
    const user = userEvent.setup();
    const createSpy = vi.spyOn(eventsApi, 'create');

    renderWithProviders(<AdminCreateEventPage />);
    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(
      await screen.findByText(/event code must be at least 2 characters/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/event name is required/i)).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();
  });
});
