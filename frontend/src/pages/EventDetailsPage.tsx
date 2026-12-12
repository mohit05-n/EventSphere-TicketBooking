import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, MapPin, Ticket, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookingDialog } from '../components/BookingDialog';
import { CategoryArtwork } from '../components/CategoryArtwork';
import { eventsApi } from '../services/eventsApi';
import { formatEventDateTime, formatINR, isEventStarted } from '../utils/format';

export function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [bookingOpen, setBookingOpen] = useState(false);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['event', id],
    queryFn: () => eventsApi.getById(id!),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="h-72 rounded-2xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

  if (isError || !data?.event) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center space-y-4">
        <h1 className="text-xl font-bold text-slate-900">Event unavailable</h1>
        <p className="text-sm text-slate-600">
          {error instanceof Error ? error.message : 'This event could not be loaded.'}
        </p>
        <Link
          to="/events"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Events
        </Link>
      </div>
    );
  }

  const event = data.event;
  const soldOut = event.seatsAvailable <= 0;
  const started = isEventStarted(event.dateTime);
  const occupiedPct =
    event.totalSeats > 0
      ? Math.round(((event.totalSeats - event.seatsAvailable) / event.totalSeats) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link
        to="/events"
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Explore Events
      </Link>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <CategoryArtwork
          category={event.category}
          eventCode={event.eventCode}
          imageUrl={event.imageUrl}
          eventName={event.name}
          venue={event.venue}
          className="h-52 sm:h-64"
        />

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{event.name}</h1>
              <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-indigo-500" />
                  {event.venue}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-indigo-500" />
                  {formatEventDateTime(event.dateTime)}
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 px-5 py-3 text-left sm:text-right shrink-0">
              <span className="block text-xs font-medium text-slate-500">Ticket Price</span>
              <span className="text-2xl font-bold text-indigo-700">
                {formatINR(event.ticketPrice)}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              About This Event
            </h2>
            <p className="text-slate-700 leading-relaxed whitespace-pre-line">
              {event.description}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                <Users className="h-4 w-4 text-slate-400" />
                Seat Availability
              </span>
              <span className={`font-semibold ${soldOut ? 'text-rose-600' : 'text-emerald-700'}`}>
                {event.seatsAvailable} available / {event.totalSeats} total
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{ width: `${occupiedPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 pt-5">
            <p className="text-xs text-slate-500">
              Instant atomic seat reservation with price lock at booking time.
            </p>
            <button
              type="button"
              disabled={soldOut || started}
              onClick={() => setBookingOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition"
            >
              <Ticket className="h-4 w-4" />
              {soldOut ? 'Sold Out' : started ? 'Event Started' : 'Book Tickets'}
            </button>
          </div>
        </div>
      </div>

      <BookingDialog event={bookingOpen ? event : null} onClose={() => setBookingOpen(false)} />
    </div>
  );
}
