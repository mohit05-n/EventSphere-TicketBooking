import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, MapPin, Ticket } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { CancelBookingDialog } from '../components/CancelBookingDialog';
import { ApiError } from '../services/apiClient';
import { bookingsApi } from '../services/bookingsApi';
import { BookingItem } from '../types/api';
import { formatEventDateTime, formatINR, isEventStarted } from '../utils/format';

export function MyBookingsPage() {
  const queryClient = useQueryClient();
  const [bookingToCancel, setBookingToCancel] = useState<BookingItem | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['bookings', 'me'],
    queryFn: () => bookingsApi.myBookings(),
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) => bookingsApi.cancel(bookingId),
    onSuccess: async () => {
      toast.success('Booking cancelled and seats restored.');
      setBookingToCancel(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['bookings', 'me'] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
      ]);
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Unable to cancel booking.';
      toast.error(msg);
      setBookingToCancel(null);
    },
  });

  const bookings = data?.bookings ?? [];

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
          <p className="text-sm text-slate-600">
            Track your active ticket reservations and cancellation history.
          </p>
        </div>
        <Link
          to="/events"
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition"
        >
          Explore More Events
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-center space-y-3"
        >
          <p className="text-sm text-rose-800">
            {error instanceof Error ? error.message : 'Failed to load bookings.'}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Retry
          </button>
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center space-y-3">
          <Ticket className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="text-lg font-semibold text-slate-900">No bookings yet</h2>
          <p className="text-sm text-slate-500">
            Browse upcoming events and reserve seats in seconds.
          </p>
          <Link
            to="/events"
            className="inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Browse Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const eventName = booking.event?.name ?? booking.eventNameSnapshot;
            const venue = booking.event?.venue ?? booking.eventVenueSnapshot;
            const eventDate = booking.event?.dateTime ?? booking.eventDateTimeSnapshot;
            const eventCode = booking.event?.eventCode ?? booking.eventCodeSnapshot;
            const isConfirmed = booking.status === 'CONFIRMED';
            const started = isEventStarted(eventDate);
            const canCancel = isConfirmed && !started;

            return (
              <article
                key={booking.id}
                className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-md border border-indigo-100">
                      {booking.bookingReference}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        isConfirmed
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {booking.status}
                    </span>
                    <span className="font-mono text-xs text-slate-400">{eventCode}</span>
                  </div>

                  <h2 className="text-lg font-semibold text-slate-900">{eventName}</h2>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      {venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-slate-400" />
                      {formatEventDateTime(eventDate)}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500">
                    Booked on {formatEventDateTime(booking.bookedAt)}
                    {booking.cancelledAt &&
                      ` • Cancelled on ${formatEventDateTime(booking.cancelledAt)}`}
                  </p>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100 shrink-0">
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-slate-500">
                      {booking.tickets} ticket{booking.tickets > 1 ? 's' : ''} ×{' '}
                      {formatINR(booking.pricePerTicket)}
                    </p>
                    <p className="text-lg font-bold text-slate-900">
                      {formatINR(booking.totalPrice)}
                    </p>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => setBookingToCancel(booking)}
                      className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition"
                    >
                      Cancel Booking
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <CancelBookingDialog
        booking={bookingToCancel}
        isPending={cancelMutation.isPending}
        onConfirm={() => {
          if (bookingToCancel) {
            cancelMutation.mutate(bookingToCancel.id);
          }
        }}
        onClose={() => setBookingToCancel(null)}
      />
    </div>
  );
}
