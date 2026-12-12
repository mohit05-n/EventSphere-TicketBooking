import { AlertTriangle, X } from 'lucide-react';
import { BookingItem } from '../types/api';
import { formatINR } from '../utils/format';

interface CancelBookingDialogProps {
  booking: BookingItem | null;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function CancelBookingDialog({
  booking,
  isPending,
  onConfirm,
  onClose,
}: CancelBookingDialogProps) {
  if (!booking) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 id="cancel-dialog-title" className="text-lg font-semibold text-slate-900">
                Cancel Reservation?
              </h2>
              <p className="text-xs font-mono text-slate-500">{booking.bookingReference}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cancellation dialog"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-sm text-slate-600">
          Are you sure you want to cancel your reservation of{' '}
          <span className="font-semibold text-slate-900">{booking.tickets} ticket(s)</span> for{' '}
          <span className="font-semibold text-slate-900">
            {booking.event?.name ?? booking.eventNameSnapshot}
          </span>{' '}
          ({formatINR(booking.totalPrice)})? The seats will immediately return to general
          availability.
        </p>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Keep Booking
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending}
            className="flex-1 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50 transition"
          >
            {isPending ? 'Cancelling...' : 'Confirm Cancellation'}
          </button>
        </div>
      </div>
    </div>
  );
}
