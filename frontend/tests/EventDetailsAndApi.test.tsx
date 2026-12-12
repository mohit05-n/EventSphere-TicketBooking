import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { EventDetailsPage } from '../src/pages/EventDetailsPage';
import { EventsDashboardPage } from '../src/pages/EventsDashboardPage';
import { adminApi } from '../src/services/adminApi';
import {
  ApiError,
  apiRequest,
  setApiToken,
  setUnauthorizedHandler,
} from '../src/services/apiClient';
import { authApi } from '../src/services/authApi';
import { bookingsApi } from '../src/services/bookingsApi';
import { eventsApi } from '../src/services/eventsApi';
import { toDateTimeLocalInput } from '../src/utils/format';
import { makeEvent, renderWithProviders } from './testUtils';

describe('EventDetailsPage and API client services', () => {
  afterEach(() => {
    setApiToken(null);
    setUnauthorizedHandler(null);
    vi.restoreAllMocks();
  });

  it('loads and renders EventDetailsPage and opens BookingDialog', async () => {
    const user = userEvent.setup();
    const evt = makeEvent({ id: 'evt-123', name: 'Detail Page Summit', seatsAvailable: 15 });
    vi.spyOn(eventsApi, 'getById').mockResolvedValueOnce({ event: evt });

    renderWithProviders(
      <Routes>
        <Route path="/events/:id" element={<EventDetailsPage />} />
      </Routes>,
      { initialEntries: ['/events/evt-123'] },
    );

    expect(await screen.findByRole('heading', { name: /detail page summit/i })).toBeInTheDocument();
    expect(screen.getByText(/15 available \/ 100 total/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('renders EventDetailsPage error state when event lookup fails', async () => {
    vi.spyOn(eventsApi, 'getById').mockRejectedValueOnce(new Error('Event not found'));

    renderWithProviders(
      <Routes>
        <Route path="/events/:id" element={<EventDetailsPage />} />
      </Routes>,
      { initialEntries: ['/events/missing-id'] },
    );

    expect(await screen.findByRole('heading', { name: /event unavailable/i })).toBeInTheDocument();
  });

  it('supports EventsDashboardPage filter panel, price/date filters, and clear filters', async () => {
    const user = userEvent.setup();
    const searchSpy = vi.spyOn(eventsApi, 'search').mockResolvedValue({
      events: [makeEvent()],
      pagination: { page: 1, limit: 9, total: 1, totalPages: 1 },
    });

    renderWithProviders(<EventsDashboardPage />);
    expect(await screen.findByText('Cloud Engineering Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /filters/i }));
    await user.type(screen.getByLabelText(/min price/i), '500');
    await user.type(screen.getByLabelText(/max price/i), '2000');

    await waitFor(() => {
      expect(searchSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ minPrice: '500', maxPrice: '2000' }),
      );
    });

    await user.click(screen.getByRole('button', { name: /clear/i }));
    await waitFor(() => {
      expect(searchSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ minPrice: undefined, maxPrice: undefined }),
      );
    });
  });

  it('attaches bearer token in apiRequest, handles 401 callback, and calls service wrappers', async () => {
    const unauthCb = vi.fn();
    setApiToken('my-jwt-token');
    setUnauthorizedHandler(unauthCb);

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    );

    await apiRequest('/api/test');
    await authApi.me();
    await eventsApi.listUpcoming();
    await eventsApi.search({ name: 'Cloud', category: 'All Events', page: 1 });
    await eventsApi.getById('123');
    await eventsApi.create({
      eventCode: 'EVT-1',
      name: 'Test',
      description: 'Desc',
      venue: 'Hall',
      category: 'Music',
      dateTime: new Date().toISOString(),
      ticketPrice: 100,
      totalSeats: 10,
    });
    await eventsApi.update('123', { name: 'Updated' });
    await eventsApi.remove('123');
    await eventsApi.addSeats('123', 10);
    await bookingsApi.book('123', 2);
    await bookingsApi.myBookings();
    await bookingsApi.cancel('b1');
    await adminApi.summary();
    await adminApi.events();

    expect(fetchMock).toHaveBeenCalled();
    const firstCallHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Headers;
    expect(firstCallHeaders.get('Authorization')).toBe('Bearer my-jwt-token');

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Expired token' } }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      }),
    );

    await expect(apiRequest('/api/protected')).rejects.toBeInstanceOf(ApiError);
    expect(unauthCb).toHaveBeenCalledTimes(1);

    expect(toDateTimeLocalInput('2026-12-20T10:30:00.000Z')).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/,
    );
    expect(toDateTimeLocalInput('invalid')).toBe('');
  });
});
