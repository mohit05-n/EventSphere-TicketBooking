export type UserRole = 'USER' | 'ADMIN';

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface AuthResponse {
  user: UserDto;
  token: string;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
  totalSeats: number;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminEventItem extends EventItem {
  confirmedBookingsCount: number;
  confirmedTicketsCount: number;
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingItem {
  id: string;
  bookingReference: string;
  userId: string;
  eventId: string;
  tickets: number;
  pricePerTicket: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
  eventCodeSnapshot: string;
  eventNameSnapshot: string;
  eventVenueSnapshot: string;
  eventDateTimeSnapshot: string;
  event?: EventItem;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminSummary {
  upcomingEvents: number;
  availableSeats: number;
  totalCapacity: number;
  soldOutEvents: number;
  confirmedBookings: number;
  totalTicketsReserved: number;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
