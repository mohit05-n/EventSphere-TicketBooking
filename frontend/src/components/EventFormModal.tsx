import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { EventItem } from '../types/api';
import { SELECTABLE_CATEGORIES } from '../utils/categories';
import { optionalImageUrlSchema } from '../utils/eventImages';
import { toDateTimeLocalInput } from '../utils/format';

const eventFormSchema = z.object({
  eventCode: z
    .string()
    .trim()
    .min(2, 'Event code must be at least 2 characters')
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, 'Only letters, numbers, hyphens, and underscores allowed'),
  name: z.string().trim().min(2, 'Event name is required').max(200),
  description: z.string().trim().min(5, 'Description must be at least 5 characters').max(5000),
  venue: z.string().trim().min(2, 'Venue is required').max(200),
  category: z.string().trim().min(2, 'Category is required').max(80),
  dateTime: z
    .string()
    .min(1, 'Date and time is required')
    .refine((v) => !Number.isNaN(Date.parse(v)) && Date.parse(v) > Date.now(), {
      message: 'Event date must be in the future',
    }),
  ticketPrice: z.coerce
    .number({ invalid_type_error: 'Ticket price must be a number' })
    .min(0, 'Ticket price cannot be negative'),
  totalSeats: z.coerce
    .number({ invalid_type_error: 'Total seats must be a number' })
    .int('Total seats must be a whole number')
    .positive('Total seats must be greater than zero')
    .max(100000),
  imageUrl: optionalImageUrlSchema,
});

export type EventFormValues = Omit<z.infer<typeof eventFormSchema>, 'imageUrl'> & {
  imageUrl?: string | null;
};

interface EventFormModalProps {
  mode: 'create' | 'edit';
  initialEvent?: EventItem | null;
  isOpen: boolean;
  isPending: boolean;
  serverError: string | null;
  onSubmit: (values: EventFormValues) => void;
  onClose: () => void;
}

function getInitialValues(
  mode: 'create' | 'edit',
  initialEvent?: EventItem | null,
): EventFormValues {
  if (mode === 'edit' && initialEvent) {
    return {
      eventCode: initialEvent.eventCode,
      name: initialEvent.name,
      description: initialEvent.description,
      venue: initialEvent.venue,
      category: initialEvent.category,
      dateTime: toDateTimeLocalInput(initialEvent.dateTime),
      ticketPrice: initialEvent.ticketPrice,
      totalSeats: initialEvent.totalSeats,
      imageUrl: initialEvent.imageUrl ?? '',
    };
  }

  return {
    eventCode: '',
    name: '',
    description: '',
    venue: '',
    category: 'Technology',
    dateTime: '',
    ticketPrice: 999,
    totalSeats: 100,
    imageUrl: '',
  };
}

export function EventFormModal({
  mode,
  initialEvent,
  isOpen,
  isPending,
  serverError,
  onSubmit,
  onClose,
}: EventFormModalProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <EventFormModalContent
      key={mode === 'edit' ? `edit-${initialEvent?.id ?? 'none'}` : 'create'}
      mode={mode}
      initialEvent={initialEvent}
      isPending={isPending}
      serverError={serverError}
      onSubmit={onSubmit}
      onClose={onClose}
    />
  );
}

function EventFormModalContent({
  mode,
  initialEvent,
  isPending,
  serverError,
  onSubmit,
  onClose,
}: Omit<EventFormModalProps, 'isOpen'>) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: getInitialValues(mode, initialEvent),
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-form-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden my-8">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 id="event-form-modal-title" className="text-lg font-semibold text-slate-900">
            {mode === 'create' ? 'Create New Event' : `Edit ${initialEvent?.name}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit((values) =>
            onSubmit({
              ...values,
              imageUrl: values.imageUrl?.trim() ? values.imageUrl.trim() : null,
            }),
          )}
          className="p-6 space-y-4"
        >
          {serverError && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800"
            >
              {serverError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="modal-eventCode" className="block text-sm font-medium text-slate-700">
                Event Code
              </label>
              <input
                id="modal-eventCode"
                type="text"
                {...register('eventCode')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.eventCode && (
                <p className="mt-1 text-xs text-rose-600">{errors.eventCode.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="modal-category" className="block text-sm font-medium text-slate-700">
                Category
              </label>
              <select
                id="modal-category"
                {...register('category')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {SELECTABLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {errors.category && (
                <p className="mt-1 text-xs text-rose-600">{errors.category.message}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="modal-name" className="block text-sm font-medium text-slate-700">
              Event Name
            </label>
            <input
              id="modal-name"
              type="text"
              {...register('name')}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
          </div>

          <div>
            <label htmlFor="modal-venue" className="block text-sm font-medium text-slate-700">
              Venue
            </label>
            <input
              id="modal-venue"
              type="text"
              {...register('venue')}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.venue && <p className="mt-1 text-xs text-rose-600">{errors.venue.message}</p>}
          </div>

          <div>
            <label htmlFor="modal-description" className="block text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="modal-description"
              rows={3}
              {...register('description')}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label htmlFor="modal-price" className="block text-sm font-medium text-slate-700">
                Price (₹)
              </label>
              <input
                id="modal-price"
                type="number"
                step="0.01"
                {...register('ticketPrice')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.ticketPrice && (
                <p className="mt-1 text-xs text-rose-600">{errors.ticketPrice.message}</p>
              )}
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="modal-seats" className="block text-sm font-medium text-slate-700">
                Total Seats
              </label>
              <input
                id="modal-seats"
                type="number"
                {...register('totalSeats')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.totalSeats && (
                <p className="mt-1 text-xs text-rose-600">{errors.totalSeats.message}</p>
              )}
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="modal-dateTime" className="block text-sm font-medium text-slate-700">
                Date & Time
              </label>
              <input
                id="modal-dateTime"
                type="datetime-local"
                {...register('dateTime')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.dateTime && (
                <p className="mt-1 text-xs text-rose-600">{errors.dateTime.message}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="modal-imageUrl" className="block text-sm font-medium text-slate-700">
              Event Photograph URL <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              id="modal-imageUrl"
              type="text"
              placeholder="/images/events/cloud-engineering-summit.webp or https://..."
              {...register('imageUrl')}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.imageUrl && (
              <p className="mt-1 text-xs text-rose-600">{errors.imageUrl.message}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {isPending ? 'Saving...' : mode === 'create' ? 'Create Event' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
