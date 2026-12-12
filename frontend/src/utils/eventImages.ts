import { z } from 'zod';

const CATEGORY_FALLBACK_IMAGES: Record<string, string> = {
  music: '/images/events/fallback-music.webp',
  technology: '/images/events/fallback-technology.webp',
  sports: '/images/events/fallback-sports.webp',
  conference: '/images/events/fallback-conference.webp',
  theatre: '/images/events/fallback-theatre.webp',
  workshops: '/images/events/fallback-workshops.webp',
};

const DEFAULT_FALLBACK_IMAGE = '/images/events/fallback-conference.webp';

const DEMO_EVENT_IMAGE_MAP: Record<string, string> = {
  'EVT-SFM-2026': '/images/events/startup-founders-meetup.webp',
  'EVT-AIML-2026': '/images/events/ai-machine-learning-workshop.webp',
  'EVT-TCF-2026': '/images/events/technology-career-fair.webp',
  'EVT-CES-2026': '/images/events/cloud-engineering-summit.webp',
  'EVT-JSD-2026': '/images/events/javascript-developers-conference.webp',
  'EVT-LMF-2026': '/images/events/live-music-festival.webp',
  'EVT-NFC-2026': '/images/events/national-football-championship.webp',
  'EVT-TPA-2026': '/images/events/theatre-performing-arts.webp',
  'EVT-DOB-2026': '/images/events/devops-automation-bootcamp.webp',
  'EVT-DIE-2026': '/images/events/design-innovation-expo.webp',
  'EVT-CSC-2026': '/images/events/cybersecurity-conference.webp',
  'EVT-DPW-2026': '/images/events/digital-photography-workshop.webp',
};

export function getCategoryFallbackImage(category: string): string {
  return CATEGORY_FALLBACK_IMAGES[category.trim().toLowerCase()] ?? DEFAULT_FALLBACK_IMAGE;
}

export interface EventImageInput {
  imageUrl?: string | null;
  category: string;
  eventCode?: string;
  name?: string;
  venue?: string;
}

export interface ResolvedEventImage {
  primarySrc: string;
  fallbackSrc: string;
  alt: string;
}

export function resolveEventImage({
  imageUrl,
  category,
  eventCode,
  name,
  venue,
}: EventImageInput): ResolvedEventImage {
  const fallbackSrc = getCategoryFallbackImage(category);
  const trimmedUrl = imageUrl?.trim();
  const normalizedCode = eventCode?.trim().toUpperCase();
  const mappedDemoSrc = normalizedCode ? DEMO_EVENT_IMAGE_MAP[normalizedCode] : undefined;

  const primarySrc =
    trimmedUrl && trimmedUrl.length > 0 ? trimmedUrl : (mappedDemoSrc ?? fallbackSrc);

  const labelName = name?.trim() || `${category} event`;
  const locationSuffix = venue?.trim() ? ` at ${venue.trim()}` : '';
  const alt = `${labelName} (${category})${locationSuffix}`;

  return {
    primarySrc,
    fallbackSrc,
    alt,
  };
}

export function isValidOptionalImageUrl(value: string | undefined): boolean {
  if (!value || value.trim().length === 0) {
    return true;
  }
  const trimmed = value.trim();
  if (trimmed.startsWith('/images/')) {
    return !trimmed.includes('..') && /^\/images\/[A-Za-z0-9/_.-]+$/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const optionalImageUrlSchema = z
  .string()
  .trim()
  .max(500, 'Image URL cannot exceed 500 characters')
  .refine(isValidOptionalImageUrl, {
    message: 'Enter a valid https/http URL or local /images/... path',
  })
  .optional()
  .or(z.literal(''));
