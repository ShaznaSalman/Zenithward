import site from '@data/site.json';

/** Format a date for display, e.g. "14 Dec 2026". */
export function formatDate(date: Date): string {
  return date.toLocaleDateString(site.locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Rough reading time in minutes for a Markdown body. */
export function readingTime(body: string | undefined): number {
  if (!body) return 1;
  const words = body.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 220));
}

/** Human-readable label for a gallery category slug. */
export const categoryLabels: Record<string, string> = {
  'deep-sky': 'Deep Sky',
  planetary: 'Planetary',
  lunar: 'Lunar',
  solar: 'Solar',
  'milky-way': 'Milky Way',
  nightscape: 'Nightscape',
};

/** Q&A topics, in display order. Keep in sync with public/admin/config.yml. */
export const qaCategories = ['Getting started', 'Telescopes & gear', 'Astrophotography', 'Processing', 'Observing', 'Workshops'] as const;

/** Show drafts while developing locally, hide them on the live site. */
export const isLive = ({ data }: { data: { draft?: boolean } }) => import.meta.env.DEV || !data.draft;

/**
 * Workshop times are "wall-clock" times at the venue (what you'd write on a poster), stored as
 * if they were UTC so they never shift with the time zone of whichever machine builds the site.
 * Always format them with timeZone: 'UTC'.
 */
export function formatWall(date: Date, opts: { time?: boolean; weekday?: boolean } = {}): string {
  const { time = false, weekday = true } = opts;
  return date.toLocaleString(site.locale, {
    timeZone: 'UTC',
    ...(weekday ? { weekday: 'short' } : {}),
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(time ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}
export const formatWallTime = (date: Date) =>
  date.toLocaleTimeString(site.locale, { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
/** "2026-12-20" for a wall-clock date, used to hide finished workshops in the browser */
export const wallDay = (date: Date) => date.toISOString().slice(0, 10);

/** Labels for blog post categories. */
export const postCategories: Record<string, string> = {
  'observing-log': 'Observing log',
  imaging: 'Imaging session',
  gear: 'Gear',
  guide: 'Guide',
};
