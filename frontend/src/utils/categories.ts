export const EVENT_CATEGORIES = [
  'All Events',
  'Music',
  'Technology',
  'Sports',
  'Conference',
  'Theatre',
  'Workshops',
] as const;

export const SELECTABLE_CATEGORIES = EVENT_CATEGORIES.filter((c) => c !== 'All Events');
