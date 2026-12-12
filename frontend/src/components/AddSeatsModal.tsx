import { PlusCircle, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { EventItem } from '../types/api';

interface AddSeatsModalProps {
  event: EventItem | null;
  isPending: boolean;
  serverError: string | null;
  onConfirm: (seats: number) => void;
  onClose: () => void;
}

export function AddSeatsModal({
  event,
  isPending,
  serverError,
  onConfirm,
  onClose,
}: AddSeatsModalProps) {
  const [seatsInput, setSeatsInput] = useState('25');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setSeatsInput('25');
    setValidationError(null);
  }, [event?.id]);

  if (!event) {
    return null;
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const num = Number(seatsInput);
    if (!Number.isInteger(num) || num <= 0) {
      setValidationError('Please enter a positive whole number of seats');
      return;
    }
    setValidationError(null);
    onConfirm(num);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-seats-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PlusCircle className="h-5 w-5 text-indigo-600" />
            <h2 id="add-seats-title" className="text-lg font-semibold text-slate-900">
              Add Seat Capacity
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add seats dialog"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-sm text-slate-600">
          Adding capacity to <span className="font-semibold text-slate-900">{event.name}</span>{' '}
          (currently {event.seatsAvailable} available / {event.totalSeats} total).
        </p>

        {(validationError || serverError) && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800"
          >
            {validationError || serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="add-seats-input" className="block text-sm font-medium text-slate-700">
              Additional Seats
            </label>
            <input
              id="add-seats-input"
              type="number"
              min={1}
              step={1}
              value={seatsInput}
              onChange={(e) => setSeatsInput(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="flex-1 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {isPending ? 'Adding...' : 'Add Seats'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
