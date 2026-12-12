import { BookingItem, EventItem } from '../types/api';
import { apiRequest } from './apiClient';

export const bookingsApi = {
  book(eventId: string, tickets: number): Promise<{ booking: BookingItem; event: EventItem }> {
    return apiRequest<{ booking: BookingItem; event: EventItem }>(`/api/events/${eventId}/book`, {
      method: 'POST',
      body: JSON.stringify({ tickets }),
    });
  },

  myBookings(): Promise<{ bookings: BookingItem[] }> {
    return apiRequest<{ bookings: BookingItem[] }>('/api/bookings/me');
  },

  cancel(bookingId: string): Promise<{ booking: BookingItem; event: EventItem }> {
    return apiRequest<{ booking: BookingItem; event: EventItem }>(
      `/api/bookings/${bookingId}/cancel`,
      {
        method: 'POST',
      },
    );
  },
};
