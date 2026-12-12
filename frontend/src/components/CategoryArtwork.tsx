import { useState } from 'react';
import { resolveEventImage } from '../utils/eventImages';

interface CategoryArtworkProps {
  category: string;
  eventCode: string;
  imageUrl?: string | null;
  eventName?: string;
  venue?: string;
  className?: string;
  zoomOnHover?: boolean;
}

export function CategoryArtwork({
  category,
  eventCode,
  imageUrl,
  eventName,
  venue,
  className = 'h-36',
  zoomOnHover = false,
}: CategoryArtworkProps) {
  const { primarySrc, fallbackSrc, alt } = resolveEventImage({
    imageUrl,
    category,
    eventCode,
    name: eventName,
    venue,
  });

  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const activeSrc = failedSrc === primarySrc ? fallbackSrc : primarySrc;

  return (
    <div className={`relative overflow-hidden bg-slate-900 ${className} select-none`}>
      <img
        src={activeSrc}
        alt={alt}
        decoding="async"
        onError={() => {
          if (activeSrc !== fallbackSrc) {
            setFailedSrc(primarySrc);
          }
        }}
        className={`absolute inset-0 h-full w-full object-cover ${
          zoomOnHover ? 'transition-transform duration-300 ease-out group-hover:scale-105' : ''
        }`}
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/65 via-slate-950/10 to-slate-950/45"
        aria-hidden="true"
      />
      <div className="relative z-10 flex h-full flex-col justify-start p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full border border-white/20 bg-slate-950/55 px-2.5 py-0.5 text-xs font-semibold tracking-wide text-white backdrop-blur-md">
            {category}
          </span>
          <span className="rounded border border-white/15 bg-slate-950/65 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-100 backdrop-blur-md">
            {eventCode}
          </span>
        </div>
      </div>
    </div>
  );
}
