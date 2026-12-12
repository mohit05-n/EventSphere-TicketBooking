import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { ApiError } from '../services/apiClient';
import { eventsApi } from '../services/eventsApi';
import { SELECTABLE_CATEGORIES } from '../utils/categories';
import { optionalImageUrlSchema } from '../utils/eventImages';

const createEventFormSchema = z.object({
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
    .min(1, 'Event date and time is required')
    .refine((v) => !Number.isNaN(Date.parse(v)) && Date.parse(v) > Date.now(), {
      message: 'Event date and time must be in the future',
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

type CreateEventFormValues = z.infer<typeof createEventFormSchema>;

export function AdminCreateEventPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateEventFormValues>({
    resolver: zodResolver(createEventFormSchema),
    defaultValues: {
      eventCode: '',
      name: '',
      description: '',
      venue: '',
      category: 'Technology',
      dateTime: '',
      ticketPrice: 999,
      totalSeats: 100,
      imageUrl: '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: CreateEventFormValues) =>
      eventsApi.create({
        ...values,
        imageUrl: values.imageUrl?.trim() ? values.imageUrl.trim() : null,
        dateTime: new Date(values.dateTime).toISOString(),
      }),
    onSuccess: async (data) => {
      toast.success(`Created ${data.event.name}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
      ]);
      navigate('/admin/events');
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Unable to create event';
      setServerError(msg);
      toast.error(msg);
    },
  });

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link
          to="/admin/events"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Manage Events
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Create Event</h1>
        <p className="text-sm text-slate-600">
          Publish a new upcoming event with unique event code and initial seat capacity.
        </p>
      </div>

      <div className="rounded-2xl bg-white p-6 sm:p-8 border border-slate-200 shadow-sm">
        <form
          onSubmit={handleSubmit((values) => {
            setServerError(null);
            mutation.mutate(values);
          })}
          className="space-y-4"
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
              <label
                htmlFor="create-eventCode"
                className="block text-sm font-medium text-slate-700"
              >
                Event Code
              </label>
              <input
                id="create-eventCode"
                type="text"
                placeholder="EVT-2026-01"
                {...register('eventCode')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.eventCode && (
                <p className="mt-1 text-xs text-rose-600">{errors.eventCode.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="create-category" className="block text-sm font-medium text-slate-700">
                Category
              </label>
              <select
                id="create-category"
                {...register('category')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
            <label htmlFor="create-name" className="block text-sm font-medium text-slate-700">
              Event Name
            </label>
            <input
              id="create-name"
              type="text"
              placeholder="Cloud Architecture Conference"
              {...register('name')}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
          </div>

          <div>
            <label htmlFor="create-venue" className="block text-sm font-medium text-slate-700">
              Venue
            </label>
            <input
              id="create-venue"
              type="text"
              placeholder="Bengaluru International Exhibition Centre"
              {...register('venue')}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.venue && <p className="mt-1 text-xs text-rose-600">{errors.venue.message}</p>}
          </div>

          <div>
            <label
              htmlFor="create-description"
              className="block text-sm font-medium text-slate-700"
            >
              Description
            </label>
            <textarea
              id="create-description"
              rows={3}
              placeholder="Describe speakers, agenda, and attendee takeaways..."
              {...register('description')}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="create-price" className="block text-sm font-medium text-slate-700">
                Ticket Price (₹)
              </label>
              <input
                id="create-price"
                type="number"
                step="0.01"
                {...register('ticketPrice')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.ticketPrice && (
                <p className="mt-1 text-xs text-rose-600">{errors.ticketPrice.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="create-seats" className="block text-sm font-medium text-slate-700">
                Total Seats
              </label>
              <input
                id="create-seats"
                type="number"
                {...register('totalSeats')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.totalSeats && (
                <p className="mt-1 text-xs text-rose-600">{errors.totalSeats.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="create-dateTime" className="block text-sm font-medium text-slate-700">
                Date & Time
              </label>
              <input
                id="create-dateTime"
                type="datetime-local"
                {...register('dateTime')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.dateTime && (
                <p className="mt-1 text-xs text-rose-600">{errors.dateTime.message}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="create-imageUrl" className="block text-sm font-medium text-slate-700">
              Event Photograph URL <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              id="create-imageUrl"
              type="text"
              placeholder="/images/events/cloud-engineering-summit.webp or https://..."
              {...register('imageUrl')}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <p className="mt-1 text-xs text-slate-500">
              Leave blank to automatically display a category-specific event photograph.
            </p>
            {errors.imageUrl && (
              <p className="mt-1 text-xs text-rose-600">{errors.imageUrl.message}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Link
              to="/admin/events"
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {mutation.isPending ? 'Creating...' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
