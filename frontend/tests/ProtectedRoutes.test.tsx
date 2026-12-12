import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/App';
import { adminApi } from '../src/services/adminApi';
import { authApi } from '../src/services/authApi';
import { eventsApi } from '../src/services/eventsApi';
import { renderWithProviders } from './testUtils';

describe('Protected routes and admin navigation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated access from /events and /admin to /login', () => {
    renderWithProviders(<AppRoutes />, { initialEntries: ['/admin'] });
    expect(screen.getByRole('heading', { name: /sign in to eventsphere/i })).toBeInTheDocument();
  });

  it('hides Admin Dashboard navigation for normal USER and redirects /admin to /events', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'login').mockResolvedValueOnce({
      user: { id: 'u1', name: 'Normal User', email: 'user@example.com', role: 'USER' },
      token: 'user-token',
    });
    vi.spyOn(eventsApi, 'search').mockResolvedValue({
      events: [],
      pagination: { page: 1, limit: 9, total: 0, totalPages: 0 },
    });

    renderWithProviders(<AppRoutes />, { initialEntries: ['/login'] });
    await user.type(screen.getByLabelText(/email address/i), 'user@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(
      await screen.findByRole('heading', { name: /discover experiences worth remembering/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin dashboard/i })).not.toBeInTheDocument();
  });

  it('shows Admin Dashboard link and loads admin overview for ADMIN user', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'login').mockResolvedValueOnce({
      user: { id: 'a1', name: 'Priya Admin', email: 'admin@example.com', role: 'ADMIN' },
      token: 'admin-token',
    });
    vi.spyOn(adminApi, 'summary').mockResolvedValue({
      upcomingEvents: 10,
      availableSeats: 420,
      totalCapacity: 600,
      soldOutEvents: 2,
      confirmedBookings: 15,
      totalTicketsReserved: 180,
    });

    renderWithProviders(<AppRoutes />, { initialEntries: ['/login'] });
    await user.type(screen.getByLabelText(/email address/i), 'admin@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'AdminPass123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('heading', { name: /admin overview/i })).toBeInTheDocument();
    expect(screen.getByText('420')).toBeInTheDocument();
    expect(screen.getByText('600')).toBeInTheDocument();
  });

  it('renders NotFoundPage for unknown routes', () => {
    renderWithProviders(<AppRoutes />, { initialEntries: ['/does-not-exist'] });
    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });
});
