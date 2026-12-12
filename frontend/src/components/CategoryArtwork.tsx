import { getCategoryTheme } from '../utils/categories';

interface CategoryArtworkProps {
  category: string;
  eventCode: string;
  className?: string;
}

export function CategoryArtwork({ category, eventCode, className = 'h-36' }: CategoryArtworkProps) {
  const theme = getCategoryTheme(category);

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${theme.bgClass} ${className} select-none`}
      aria-hidden="true"
    >
      <svg
        className="absolute inset-0 h-full w-full opacity-25"
        viewBox="0 0 320 140"
        preserveAspectRatio="none"
      >
        <circle cx="270" cy="24" r="56" fill={theme.secondaryHex} />
        <circle cx="290" cy="118" r="42" fill={theme.accentHex} />
        <path
          d="M0 110 Q 80 72 160 105 T 320 88 L 320 140 L 0 140 Z"
          fill={theme.secondaryHex}
          fillOpacity="0.35"
        />
      </svg>
      <div className="relative z-10 flex h-full flex-col justify-between p-4">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold tracking-wide text-white backdrop-blur-sm">
            {category}
          </span>
          <span className="rounded bg-slate-950/35 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-100">
            {eventCode}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-6 rounded-full bg-white/70" />
          <span className="h-1.5 w-2 rounded-full bg-white/40" />
        </div>
      </div>
    </div>
  );
}
