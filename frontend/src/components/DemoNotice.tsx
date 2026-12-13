import { Info } from 'lucide-react';

interface DemoNoticeProps {
  variant?: 'inline' | 'footer';
}

export function DemoNotice({ variant = 'inline' }: DemoNoticeProps) {
  if (variant === 'footer') {
    return (
      <footer className="border-t border-slate-200 bg-white/80 py-3.5 px-4 text-center text-xs text-slate-500">
        <p className="mx-auto flex max-w-4xl items-center justify-center gap-1.5">
          <Info className="h-3.5 w-3.5 shrink-0 text-indigo-500" aria-hidden="true" />
          <span>
            EventSphere is a demonstration platform with fictional events and simulated ticket
            reservations — no real payments are processed.
          </span>
        </p>
      </footer>
    );
  }

  return (
    <div
      role="note"
      className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white/90 px-4 py-3 text-xs text-slate-600 shadow-sm"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden="true" />
      <p className="leading-relaxed">
        EventSphere is a demonstration platform with fictional events and simulated ticket
        reservations — no real payments are processed.
      </p>
    </div>
  );
}
