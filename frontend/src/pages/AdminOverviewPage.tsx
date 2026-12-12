import { useQuery } from '@tanstack/react-query';
import { Armchair, CalendarDays, Layers, PlusSquare, TicketCheck, TicketX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { adminApi } from '../services/adminApi';

export function AdminOverviewPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'summary'],
    queryFn: () => adminApi.summary(),
  });

  const cards = data
    ? [
        {
          label: 'Upcoming Events',
          value: data.upcomingEvents,
          icon: CalendarDays,
          accent: 'bg-indigo-50 text-indigo-600',
        },
        {
          label: 'Available Seats',
          value: data.availableSeats,
          icon: Armchair,
          accent: 'bg-emerald-50 text-emerald-600',
        },
        {
          label: 'Total Event Capacity',
          value: data.totalCapacity,
          icon: Layers,
          accent: 'bg-violet-50 text-violet-600',
        },
        {
          label: 'Sold-Out Events',
          value: data.soldOutEvents,
          icon: TicketX,
          accent: 'bg-rose-50 text-rose-600',
        },
      ]
    : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Overview</h1>
          <p className="text-sm text-slate-600">
            Live capacity metrics and booking activity across EventSphere.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/admin/events"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Manage Events
          </Link>
          <Link
            to="/admin/events/new"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <PlusSquare className="h-4 w-4" />
            Create Event
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <div role="alert" className="rounded-2xl bg-rose-50 border border-rose-200 p-6 space-y-3">
          <p className="text-sm text-rose-800">
            {error instanceof Error ? error.message : 'Unable to load admin summary.'}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-500">{card.label}</p>
                    <p className="mt-1 text-3xl font-bold text-slate-900">{card.value}</p>
                  </div>
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${card.accent}`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                </div>
              );
            })}
          </div>

          {data && (
            <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <TicketCheck className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="font-semibold text-slate-900">Confirmed Reservation Activity</h2>
                  <p className="text-sm text-slate-600">
                    {data.confirmedBookings} confirmed booking(s) totaling{' '}
                    {data.totalTicketsReserved} reserved ticket(s).
                  </p>
                </div>
              </div>
              <Link
                to="/admin/events"
                className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              >
                View Event Inventory →
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
