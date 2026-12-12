import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, CheckCircle2, MapPin, Minus, Plus, Ticket, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CategoryArtwork } from './CategoryArtwork';
import { ApiError } from '../services/apiClient';
import { bookingsApi } from '../services/bookingsApi';
import { BookingItem, EventItem } from '../types/api';
import {
  calculateExactTotal,
  formatEventDateTime,
  formatINR,
  isEventStarted,
} from '../utils/format';

interface BookingDialogProps {
  event: EventItem | null;
  onClose: () => void;
}

export function BookingDialog({ event, onClose }: BookingDialogProps) {
  const queryClient = useQueryClient();
  const [tickets, setTickets] = useState(1);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setTickets(1);
    setConfirmedBooking(null);
    setErrorMessage(null);
  }, [event?.id]);

  const mutation = useMutation({
    mutationFn: (qty: number) => bookingsApi.book(event!.id, qty),
    onSuccess: async (data) => {
      setConfirmedBooking(data.booking);
      setErrorMessage(null);
      toast.success(`Reservation confirmed (${data.booking.bookingReference})`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['events'] }),
        queryClient.invalidateQueries({ queryKey: ['event', event!.id] }),
        queryClient.invalidateQueries({ queryKey: ['bookings', 'me'] }),
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
      ]);
    },
    onError: async (err) => {
      const msg =
        err instanceof ApiError ? err.message : 'Unable to complete booking. Please try again.';
      setErrorMessage(msg);
      toast.error(msg);
      if (event) {
        await queryClient.invalidateQueries({ queryKey: ['events'] });
        await queryClient.invalidateQueries({ queryKey: ['event', event.id] });
      }
    },
  });

  if (!event) {
    return null;
  }

  const started = isEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const maxSelectable = Math.min(Math.max(event.seatsAvailable, 1), 50);
  const totalAmount = calculateExactTotal(event.ticketPrice, tickets);

  const decrement = () => setTickets((prev) => Math.max(1, prev - 1));
  const increment = () => setTickets((prev) => Math.min(maxSelectable, prev + 1));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <Ticket className="h-5 w-5 text-indigo-600" />
            <h2 id="booking-dialog-title" className="text-lg font-semibold text-slate-900">
              {confirmedBooking ? 'Booking Confirmed' : 'Reserve Tickets'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close booking dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {confirmedBooking ? (
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3 rounded-xl bg-emerald-50 border border-emerald-200 p-4">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-emerald-900">Seats reserved successfully</p>
                <p className="mt-1 text-sm text-emerald-800">
                  Reference:{' '}
                  <span className="font-mono font-semibold">
                    {confirmedBooking.bookingReference}
                  </span>
                </p>
              </div>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Event</dt>
                <dd className="font-medium text-slate-900 text-right">{event.name}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Tickets</dt>
                <dd className="font-medium text-slate-900">{confirmedBooking.tickets}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2.5">
                <dt className="font-semibold text-slate-900">Reservation Total</dt>
                <dd className="font-bold text-indigo-700">
                  {formatINR(confirmedBooking.totalPrice)}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="p-6 space-y-4">
            <CategoryArtwork
              category={event.category}
              eventCode={event.eventCode}
              imageUrl={event.imageUrl}
              eventName={event.name}
              venue={event.venue}
              className="h-28 rounded-xl"
            />
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-900">{event.name}</h3>
                <span className="font-mono text-xs text-slate-500">{event.eventCode}</span>
              </div>
              <p className="flex items-center gap-1.5 text-xs text-slate-600">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {event.venue}
              </p>
              <p className="flex items-center gap-1.5 text-xs text-slate-600">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                {formatEventDateTime(event.dateTime)}
              </p>
              <div className="pt-1 flex items-center justify-between text-xs">
                <span className="text-slate-500">Available seats</span>
                <span className={`font-semibold ${soldOut ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {event.seatsAvailable} of {event.totalSeats}
                </span>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800"
              >
                {errorMessage}
              </div>
            )}

            <div className="flex items-center justify-between">
              <div>
                <span className="block text-sm font-medium text-slate-900">Ticket quantity</span>
                <span className="text-xs text-slate-500">
                  {formatINR(event.ticketPrice)} per ticket
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={decrement}
                  disabled={tickets <= 1 || mutation.isPending || soldOut || started}
                  aria-label="Decrease ticket quantity"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span
                  data-testid="ticket-quantity-value"
                  className="w-8 text-center text-base font-semibold text-slate-900"
                >
                  {tickets}
                </span>
                <button
                  type="button"
                  onClick={increment}
                  disabled={tickets >= maxSelectable || mutation.isPending || soldOut || started}
                  aria-label="Increase ticket quantity"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 px-4 py-3 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">Total Amount</span>
              <span data-testid="booking-total-price" className="text-lg font-bold text-indigo-700">
                {formatINR(totalAmount)}
              </span>
            </div>

            <p className="text-xs text-slate-500">
              This action creates a seat reservation on EventSphere. No online payment is processed.
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={mutation.isPending}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => mutation.mutate(tickets)}
                disabled={mutation.isPending || soldOut || started}
                className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition"
              >
                {mutation.isPending ? 'Reserving...' : 'Confirm Booking'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
