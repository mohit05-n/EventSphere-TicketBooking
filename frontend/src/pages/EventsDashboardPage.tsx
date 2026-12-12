import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  SlidersHorizontal,
  Ticket,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookingDialog } from '../components/BookingDialog';
import { CategoryArtwork } from '../components/CategoryArtwork';
import { useDebounce } from '../hooks/useDebounce';
import { eventsApi } from '../services/eventsApi';
import { EventItem } from '../types/api';
import { EVENT_CATEGORIES } from '../utils/categories';
import { formatEventDateTime, formatINR, isEventStarted } from '../utils/format';

export function EventsDashboardPage() {
  const [nameInput, setNameInput] = useState('');
  const [venueInput, setVenueInput] = useState('');
  const [category, setCategory] = useState<string>('All Events');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const debouncedName = useDebounce(nameInput, 300);
  const debouncedVenue = useDebounce(venueInput, 300);

  const searchParams = {
    name: debouncedName || undefined,
    venue: debouncedVenue || undefined,
    category: category === 'All Events' ? undefined : category,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    minPrice: minPrice || undefined,
    maxPrice: maxPrice || undefined,
    page,
    limit: 9,
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['events', 'search', searchParams],
    queryFn: () => eventsApi.search(searchParams),
  });

  const events = data?.events ?? [];
  const pagination = data?.pagination;

  const hasActiveFilters = Boolean(
    nameInput ||
    venueInput ||
    category !== 'All Events' ||
    startDate ||
    endDate ||
    minPrice ||
    maxPrice,
  );

  const clearFilters = () => {
    setNameInput('');
    setVenueInput('');
    setCategory('All Events');
    setStartDate('');
    setEndDate('');
    setMinPrice('');
    setMaxPrice('');
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <section className="rounded-2xl bg-slate-900 px-6 py-7 sm:px-8 text-white shadow-sm">
        <div className="max-w-2xl space-y-2">
          <span className="inline-flex items-center rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-200 border border-indigo-400/30">
            Live Seat Availability
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Discover experiences worth remembering.
          </h1>
          <p className="text-sm text-slate-300">
            Browse curated conferences, live concerts, workshops, and championships across India.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Event categories"
        >
          {EVENT_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setCategory(cat);
                  setPage(1);
                }}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  setPage(1);
                }}
                placeholder="Search events by name..."
                aria-label="Search events by name"
                className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="relative flex-1">
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={venueInput}
                onChange={(e) => {
                  setVenueInput(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter by venue or city..."
                aria-label="Filter by venue"
                className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((prev) => !prev)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                <XCircle className="h-4 w-4" />
                Clear
              </button>
            )}
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-slate-100 pt-3">
              <div>
                <label
                  htmlFor="filter-start-date"
                  className="block text-xs font-medium text-slate-600"
                >
                  From Date
                </label>
                <input
                  id="filter-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setPage(1);
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="filter-end-date"
                  className="block text-xs font-medium text-slate-600"
                >
                  To Date
                </label>
                <input
                  id="filter-end-date"
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setPage(1);
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="filter-min-price"
                  className="block text-xs font-medium text-slate-600"
                >
                  Min Price (₹)
                </label>
                <input
                  id="filter-min-price"
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(e) => {
                    setMinPrice(e.target.value);
                    setPage(1);
                  }}
                  placeholder="0"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="filter-max-price"
                  className="block text-xs font-medium text-slate-600"
                >
                  Max Price (₹)
                </label>
                <input
                  id="filter-max-price"
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => {
                    setMaxPrice(e.target.value);
                    setPage(1);
                  }}
                  placeholder="5000"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {isLoading ? (
        <div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          aria-label="Loading events"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-white border border-slate-200 overflow-hidden animate-pulse"
            >
              <div className="h-36 bg-slate-200" />
              <div className="p-5 space-y-3">
                <div className="h-5 w-2/3 rounded bg-slate-200" />
                <div className="h-4 w-1/2 rounded bg-slate-100" />
                <div className="h-4 w-3/4 rounded bg-slate-100" />
                <div className="h-10 w-full rounded-xl bg-slate-200 mt-4" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-center space-y-3"
        >
          <p className="text-sm font-medium text-rose-900">
            {error instanceof Error ? error.message : 'Failed to load upcoming events.'}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center space-y-3">
          <Ticket className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="text-lg font-semibold text-slate-900">No matching events found</h2>
          <p className="text-sm text-slate-500">
            Try adjusting your search keywords, category, or price range.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Reset All Filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event) => {
              const soldOut = event.seatsAvailable <= 0;
              const started = isEventStarted(event.dateTime);
              const disabled = soldOut || started;

              return (
                <article
                  key={event.id}
                  className="group flex flex-col rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition overflow-hidden"
                >
                  <CategoryArtwork
                    category={event.category}
                    eventCode={event.eventCode}
                    imageUrl={event.imageUrl}
                    eventName={event.name}
                    venue={event.venue}
                    zoomOnHover
                  />

                  <div className="flex-1 p-5 flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/events/${event.id}`}
                          className="text-lg font-semibold text-slate-900 hover:text-indigo-600 transition line-clamp-2"
                        >
                          {event.name}
                        </Link>
                      </div>

                      <div className="space-y-1.5 text-sm text-slate-600">
                        <p className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                          <span className="truncate">{event.venue}</span>
                        </p>
                        <p className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                          <span>{formatEventDateTime(event.dateTime)}</span>
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 border-t border-slate-100 pt-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="block text-xs text-slate-500">Ticket Price</span>
                          <span className="text-lg font-bold text-slate-900">
                            {formatINR(event.ticketPrice)}
                          </span>
                        </div>
                        <div className="text-right">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                              soldOut
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : event.seatsAvailable <= 15
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {soldOut ? 'Sold Out' : `${event.seatsAvailable} seats left`}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          to={`/events/${event.id}`}
                          className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                        >
                          Details
                        </Link>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => setSelectedEvent(event)}
                          className="flex-1 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition"
                        >
                          {soldOut ? 'Sold Out' : started ? 'Event Started' : 'Book Tickets'}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 pt-4">
              <p className="text-sm text-slate-600">
                Page <span className="font-semibold">{pagination.page}</span> of{' '}
                <span className="font-semibold">{pagination.totalPages}</span> ({pagination.total}{' '}
                events)
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <BookingDialog event={selectedEvent} onClose={() => setSelectedEvent(null)} />
    </div>
  );
}
