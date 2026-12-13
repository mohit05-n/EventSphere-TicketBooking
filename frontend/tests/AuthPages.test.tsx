import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/App';
import { ApiError } from '../src/services/apiClient';
import { authApi } from '../src/services/authApi';
import { eventsApi } from '../src/services/eventsApi';
import { renderWithProviders } from './testUtils';

describe('Authentication pages', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates registration fields and rejects weak passwords before API call', async () => {
    const user = userEvent.setup();
    const registerSpy = vi.spyOn(authApi, 'register');

    renderWithProviders(<AppRoutes />, { initialEntries: ['/register'] });

    await user.type(screen.getByLabelText(/full name/i), 'A');
    await user.type(screen.getByLabelText(/email address/i), 'bad-email');
    await user.type(screen.getByLabelText(/^password$/i), 'weak');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/full name must be at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
    expect(registerSpy).not.toHaveBeenCalled();
  });

  it('toggles password visibility and renders server auth error on failed login', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'login').mockRejectedValueOnce(
      new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'),
    );

    renderWithProviders(<AppRoutes />, { initialEntries: ['/login'] });

    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    expect(passwordInput.type).toBe('password');
    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput.type).toBe('text');

    await user.type(screen.getByLabelText(/email address/i), 'user@example.com');
    await user.type(passwordInput, 'WrongPass123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('logs in USER and navigates to Events Dashboard', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'login').mockResolvedValueOnce({
      user: { id: 'u1', name: 'Aarav', email: 'aarav@example.com', role: 'USER' },
      token: 'jwt-token',
    });
    vi.spyOn(eventsApi, 'search').mockResolvedValueOnce({
      events: [],
      pagination: { page: 1, limit: 9, total: 0, totalPages: 0 },
    });

    renderWithProviders(<AppRoutes />, { initialEntries: ['/login'] });

    await user.type(screen.getByLabelText(/email address/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /discover experiences worth remembering/i }),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByText(/demonstration platform.*fictional events.*no real payments/i),
    ).toBeInTheDocument();
  });

  it('displays public demonstration notice about fictional events and no real payments on auth pages', () => {
    renderWithProviders(<AppRoutes />, { initialEntries: ['/login'] });
    expect(
      screen.getByText(/demonstration platform.*fictional events.*no real payments/i),
    ).toBeInTheDocument();

    renderWithProviders(<AppRoutes />, { initialEntries: ['/register'] });
    expect(
      screen.getAllByText(/demonstration platform.*fictional events.*no real payments/i).length,
    ).toBeGreaterThanOrEqual(2);
  });
});
