import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, PlusCircle, PlusSquare, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { DeleteEventModal } from '../components/DeleteEventModal';
import { EventFormModal, EventFormValues } from '../components/EventFormModal';
import { adminApi } from '../services/adminApi';
import { ApiError } from '../services/apiClient';
import { eventsApi } from '../services/eventsApi';
import { AdminEventItem } from '../types/api';
import { formatINR, formatShortDate, isEventStarted } from '../utils/format';

export function AdminEventsPage() {
  const queryClient = useQueryClient();
  const [editingEvent, setEditingEvent] = useState<AdminEventItem | null>(null);
  const [addingSeatsEvent, setAddingSeatsEvent] = useState<AdminEventItem | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<AdminEventItem | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'events'],
    queryFn: () => adminApi.events(),
  });

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin'] }),
      queryClient.invalidateQueries({ queryKey: ['events'] }),
    ]);
  };

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: EventFormValues }) =>
      eventsApi.update(id, {
        ...values,
        dateTime: new Date(values.dateTime).toISOString(),
      }),
    onSuccess: async () => {
      toast.success('Event updated successfully');
      setEditingEvent(null);
      setModalError(null);
      await invalidateAll();
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Unable to update event';
      setModalError(msg);
      toast.error(msg);
    },
  });

  const addSeatsMutation = useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) => eventsApi.addSeats(id, seats),
    onSuccess: async () => {
      toast.success('Seats added to event capacity');
      setAddingSeatsEvent(null);
      setModalError(null);
      await invalidateAll();
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Unable to add seats';
      setModalError(msg);
      toast.error(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => eventsApi.remove(id),
    onSuccess: async () => {
      toast.success('Event deleted');
      setDeletingEvent(null);
      setModalError(null);
      await invalidateAll();
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Unable to delete event';
      setModalError(msg);
      toast.error(msg);
    },
  });

  const events = data?.events ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Manage Events</h1>
          <p className="text-sm text-slate-600">
            Update event schedules, adjust ticket pricing, expand seat capacity, or retire events.
          </p>
        </div>
        <Link
          to="/admin/events/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <PlusSquare className="h-4 w-4" />
          Create Event
        </Link>
      </div>

      {isLoading ? (
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : isError ? (
        <div role="alert" className="rounded-2xl bg-rose-50 border border-rose-200 p-6 space-y-3">
          <p className="text-sm text-rose-800">
            {error instanceof Error ? error.message : 'Failed to load events.'}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Retry
          </button>
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">No events created yet</h2>
          <p className="text-sm text-slate-500">
            Create your first event to start accepting reservations.
          </p>
          <Link
            to="/admin/events/new"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Create Event
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-2.5 py-3">Code</th>
                  <th className="px-2.5 py-3">Event</th>
                  <th className="px-2.5 py-3">Category</th>
                  <th className="px-2.5 py-3">Venue</th>
                  <th className="px-2.5 py-3">Date</th>
                  <th className="px-2.5 py-3">Price</th>
                  <th className="px-2.5 py-3">Capacity</th>
                  <th className="px-2.5 py-3">Status</th>
                  <th className="px-2.5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((event) => {
                  const started = isEventStarted(event.dateTime);
                  const soldOut = event.seatsAvailable === 0;
                  const statusLabel = started ? 'Past' : soldOut ? 'Sold Out' : 'Upcoming';
                  const statusClass = started
                    ? 'bg-slate-100 text-slate-600'
                    : soldOut
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-emerald-50 text-emerald-700';

                  return (
                    <tr key={event.id} className="hover:bg-slate-50/70">
                      <td className="px-2.5 py-3 font-mono text-xs font-medium text-slate-600 whitespace-nowrap">
                        {event.eventCode}
                      </td>
                      <td className="px-2.5 py-3 font-semibold text-slate-900 max-w-[145px] truncate">
                        {event.name}
                      </td>
                      <td className="px-2.5 py-3 text-slate-600 whitespace-nowrap">
                        {event.category}
                      </td>
                      <td className="px-2.5 py-3 text-slate-600 max-w-[110px] truncate">
                        {event.venue}
                      </td>
                      <td className="px-2.5 py-3 text-slate-600 whitespace-nowrap">
                        {formatShortDate(event.dateTime)}
                      </td>
                      <td className="px-2.5 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {formatINR(event.ticketPrice)}
                      </td>
                      <td className="px-2.5 py-3 text-slate-700 whitespace-nowrap">
                        <span className="font-semibold">{event.seatsAvailable}</span> /{' '}
                        {event.totalSeats}
                      </td>
                      <td className="px-2.5 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${statusClass}`}
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td className="px-2.5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setModalError(null);
                              setEditingEvent(event);
                            }}
                            aria-label={`Edit ${event.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setModalError(null);
                              setAddingSeatsEvent(event);
                            }}
                            aria-label={`Add seats to ${event.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                          >
                            <PlusCircle className="h-3.5 w-3.5" />
                            Seats
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setModalError(null);
                              setDeletingEvent(event);
                            }}
                            aria-label={`Delete ${event.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <EventFormModal
        mode="edit"
        initialEvent={editingEvent}
        isOpen={Boolean(editingEvent)}
        isPending={updateMutation.isPending}
        serverError={modalError}
        onSubmit={(values) => {
          if (editingEvent) {
            updateMutation.mutate({ id: editingEvent.id, values });
          }
        }}
        onClose={() => {
          setEditingEvent(null);
          setModalError(null);
        }}
      />

      <AddSeatsModal
        event={addingSeatsEvent}
        isPending={addSeatsMutation.isPending}
        serverError={modalError}
        onConfirm={(seats) => {
          if (addingSeatsEvent) {
            addSeatsMutation.mutate({ id: addingSeatsEvent.id, seats });
          }
        }}
        onClose={() => {
          setAddingSeatsEvent(null);
          setModalError(null);
        }}
      />

      <DeleteEventModal
        event={deletingEvent}
        isPending={deleteMutation.isPending}
        serverError={modalError}
        onConfirm={() => {
          if (deletingEvent) {
            deleteMutation.mutate(deletingEvent.id);
          }
        }}
        onClose={() => {
          setDeletingEvent(null);
          setModalError(null);
        }}
      />
    </div>
  );
}
