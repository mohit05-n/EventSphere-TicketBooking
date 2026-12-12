import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from '../src/contexts/AuthContext';
import { setApiToken } from '../src/services/apiClient';
import { EventItem } from '../src/types/api';

export function makeTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

export function renderWithProviders(
  ui: ReactNode,
  { initialEntries = ['/'] }: { initialEntries?: string[] } = {},
) {
  setApiToken(null);
  const queryClient = makeTestQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={initialEntries}>
          {ui}
          <Toaster />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

export function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  const futureDate = new Date(Date.now() + 10 * 86400_000).toISOString();
  return {
    id: '11111111-1111-4111-8111-111111111111',
    eventCode: 'EVT-TEST-01',
    name: 'Cloud Engineering Summit',
    description: 'Deep dive into distributed systems.',
    venue: 'Bengaluru Convention Centre',
    category: 'Technology',
    dateTime: futureDate,
    ticketPrice: 1500,
    seatsAvailable: 25,
    totalSeats: 100,
    imageUrl: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}
