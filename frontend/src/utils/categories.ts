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

export interface CategoryTheme {
  bgClass: string;
  accentHex: string;
  secondaryHex: string;
  badgeClass: string;
}

const DEFAULT_THEME: CategoryTheme = {
  bgClass: 'from-slate-800 to-indigo-900',
  accentHex: '#4f46e5',
  secondaryHex: '#7c3aed',
  badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

const CATEGORY_THEMES: Record<string, CategoryTheme> = {
  music: {
    bgClass: 'from-violet-900 to-indigo-900',
    accentHex: '#7c3aed',
    secondaryHex: '#c084fc',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  technology: {
    bgClass: 'from-slate-900 to-indigo-900',
    accentHex: '#4f46e5',
    secondaryHex: '#38bdf8',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  sports: {
    bgClass: 'from-slate-900 to-emerald-900',
    accentHex: '#059669',
    secondaryHex: '#34d399',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  conference: {
    bgClass: 'from-slate-800 to-slate-900',
    accentHex: '#4338ca',
    secondaryHex: '#818cf8',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  theatre: {
    bgClass: 'from-slate-900 to-rose-900',
    accentHex: '#e11d48',
    secondaryHex: '#fb7185',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  workshops: {
    bgClass: 'from-indigo-900 to-slate-900',
    accentHex: '#6366f1',
    secondaryHex: '#a5b4fc',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

export function getCategoryTheme(category: string): CategoryTheme {
  return CATEGORY_THEMES[category.trim().toLowerCase()] ?? DEFAULT_THEME;
}
