import { EventItem, PaginationMeta } from '../types/api';
import { apiRequest } from './apiClient';

export interface SearchEventsParams {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
  page?: number;
  limit?: number;
}

export interface SearchEventsResponse {
  events: EventItem[];
  pagination: PaginationMeta;
}

export interface EventPayload {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
  imageUrl?: string | null;
}

export const eventsApi = {
  listUpcoming(): Promise<{ events: EventItem[] }> {
    return apiRequest<{ events: EventItem[] }>('/api/events');
  },

  search(params: SearchEventsParams): Promise<SearchEventsResponse> {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== '' && val !== 'All Events') {
        query.set(key, String(val));
      }
    });
    const qs = query.toString();
    return apiRequest<SearchEventsResponse>(`/api/events/search${qs ? `?${qs}` : ''}`);
  },

  getById(id: string): Promise<{ event: EventItem }> {
    return apiRequest<{ event: EventItem }>(`/api/events/${id}`);
  },

  create(payload: EventPayload): Promise<{ event: EventItem }> {
    return apiRequest<{ event: EventItem }>('/api/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(
    id: string,
    payload: Partial<Omit<EventPayload, 'totalSeats'>> & { totalSeats?: number },
  ): Promise<{ event: EventItem }> {
    return apiRequest<{ event: EventItem }>(`/api/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  remove(id: string): Promise<{ deleted: boolean; id: string }> {
    return apiRequest<{ deleted: boolean; id: string }>(`/api/events/${id}`, {
      method: 'DELETE',
    });
  },

  addSeats(id: string, seats: number): Promise<{ event: EventItem }> {
    return apiRequest<{ event: EventItem }>(`/api/events/${id}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    });
  },
};
