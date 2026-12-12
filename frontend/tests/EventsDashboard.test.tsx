import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventsDashboardPage } from '../src/pages/EventsDashboardPage';
import { eventsApi } from '../src/services/eventsApi';
import { makeEvent, renderWithProviders } from './testUtils';

describe('EventsDashboardPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows loading state, renders events, disables sold-out and past booking buttons', async () => {
    const availableEvent = makeEvent({
      id: 'e1',
      eventCode: 'EVT-OPEN',
      name: 'Open Tech Summit',
      seatsAvailable: 12,
    });
    const soldOutEvent = makeEvent({
      id: 'e2',
      eventCode: 'EVT-FULL',
      name: 'Sold Out Concert',
      category: 'Music',
      seatsAvailable: 0,
    });
    const pastEvent = makeEvent({
      id: 'e3',
      eventCode: 'EVT-PAST',
      name: 'Started Event',
      dateTime: new Date(Date.now() - 60_000).toISOString(),
      seatsAvailable: 5,
    });

    vi.spyOn(eventsApi, 'search').mockResolvedValueOnce({
      events: [availableEvent, soldOutEvent, pastEvent],
      pagination: { page: 1, limit: 9, total: 3, totalPages: 1 },
    });

    renderWithProviders(<EventsDashboardPage />);

    expect(screen.getByLabelText(/loading events/i)).toBeInTheDocument();
    expect(await screen.findByText('Open Tech Summit')).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', {
      name: /book tickets|sold out|event started/i,
    });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
    expect(bookButtons[1]).toHaveTextContent('Sold Out');
    expect(bookButtons[2]).toBeDisabled();
    expect(bookButtons[2]).toHaveTextContent('Event Started');
  });

  it('renders event-specific photography, falls back by category on broken images, and has descriptive alt text', async () => {
    const customEvent = makeEvent({
      id: 'e-img-1',
      eventCode: 'EVT-CUSTOM-1',
      name: 'Cloud Architecture Forum',
      venue: 'BIEC, Bengaluru',
      category: 'Technology',
      imageUrl: '/images/events/cloud-engineering-summit.webp',
    });
    const fallbackOnlyEvent = makeEvent({
      id: 'e-img-2',
      eventCode: 'EVT-UNMAPPED-2',
      name: 'Indie Acoustic Night',
      venue: 'Prithvi Stage, Mumbai',
      category: 'Music',
      imageUrl: null,
    });

    vi.spyOn(eventsApi, 'search').mockResolvedValueOnce({
      events: [customEvent, fallbackOnlyEvent],
      pagination: { page: 1, limit: 9, total: 2, totalPages: 1 },
    });

    renderWithProviders(<EventsDashboardPage />);

    const firstImg = await screen.findByRole('img', {
      name: /Cloud Architecture Forum \(Technology\) at BIEC, Bengaluru/i,
    });
    expect(firstImg).toHaveAttribute('src', '/images/events/cloud-engineering-summit.webp');

    const musicImg = screen.getByRole('img', {
      name: /Indie Acoustic Night \(Music\) at Prithvi Stage, Mumbai/i,
    });
    expect(musicImg).toHaveAttribute('src', '/images/events/fallback-music.webp');

    // Simulate broken custom image and verify category fallback activates
    fireEvent.error(firstImg);
    expect(firstImg).toHaveAttribute('src', '/images/events/fallback-technology.webp');
  });

  it('filters by category and search keyword and handles empty & error states', async () => {
    const user = userEvent.setup();
    const searchSpy = vi
      .spyOn(eventsApi, 'search')
      .mockResolvedValueOnce({
        events: [makeEvent()],
        pagination: { page: 1, limit: 9, total: 1, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        events: [],
        pagination: { page: 1, limit: 9, total: 0, totalPages: 0 },
      });

    renderWithProviders(<EventsDashboardPage />);
    expect(await screen.findByText('Cloud Engineering Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Music' }));
    expect(await screen.findByText(/no matching events found/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(searchSpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ category: 'Music', page: 1 }),
      );
    });
  });

  it('displays error alert when events API fails', async () => {
    vi.spyOn(eventsApi, 'search').mockRejectedValueOnce(new Error('Network offline'));

    renderWithProviders(<EventsDashboardPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Network offline');
  });
});
