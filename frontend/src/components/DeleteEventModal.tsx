import { Trash2, X } from 'lucide-react';
import { AdminEventItem } from '../types/api';

interface DeleteEventModalProps {
  event: AdminEventItem | null;
  isPending: boolean;
  serverError: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

export function DeleteEventModal({
  event,
  isPending,
  serverError,
  onConfirm,
  onClose,
}: DeleteEventModalProps) {
  if (!event) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-event-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <Trash2 className="h-5 w-5" />
            </div>
            <div>
              <h2 id="delete-event-title" className="text-lg font-semibold text-slate-900">
                Delete Event?
              </h2>
              <p className="text-xs font-mono text-slate-500">{event.eventCode}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close delete confirmation"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-sm text-slate-600">
          Are you sure you want to archive{' '}
          <span className="font-semibold text-slate-900">{event.name}</span>? Soft-deleted events
          are removed from upcoming listings while preserving historical records. Events with active
          confirmed bookings cannot be deleted.
        </p>

        {serverError && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800"
          >
            {serverError}
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending}
            className="flex-1 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            {isPending ? 'Deleting...' : 'Delete Event'}
          </button>
        </div>
      </div>
    </div>
  );
}
