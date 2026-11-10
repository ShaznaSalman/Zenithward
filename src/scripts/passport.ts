/**
 * Sky passport: which Sky Atlas targets you've observed, saved in this browser (localStorage).
 * Shared by the Atlas "Log it" buttons and the /passport/ page.
 */
export type Entry = { date: string }; // ISO date the object was logged
export type Passport = Record<string, Entry>;

const KEY = 'sky-passport';

export function load(): Passport {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

export function save(p: Passport) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {}
  window.dispatchEvent(new CustomEvent('passport:change'));
}

export function toggle(id: string): boolean {
  const p = load();
  if (p[id]) delete p[id];
  else p[id] = { date: new Date().toISOString() };
  save(p);
  return Boolean(p[id]);
}

type T = { id: string; type: string; catalog: string };

/** Badges, earned from what you've logged. */
export const BADGES: { id: string; name: string; desc: string; test: (logged: T[], total: number) => boolean }[] = [
  { id: 'first-light', name: 'First Light', desc: 'Log your first object', test: (l) => l.length >= 1 },
  { id: 'messier', name: 'Messier Hunter', desc: 'Log 5 Messier objects', test: (l) => l.filter((t) => /^M\d/.test(t.catalog)).length >= 5 },
  { id: 'galaxies', name: 'Island Universes', desc: 'Log 3 galaxies', test: (l) => l.filter((t) => t.type === 'Galaxy').length >= 3 },
  { id: 'clusters', name: 'Star City', desc: 'Log 3 star clusters', test: (l) => l.filter((t) => /cluster/i.test(t.type)).length >= 3 },
  { id: 'nebulae', name: 'Cloud Walker', desc: 'Log 3 nebulae', test: (l) => l.filter((t) => /nebula/i.test(t.type)).length >= 3 },
  { id: 'doubles', name: 'Double Vision', desc: 'Split 2 double stars', test: (l) => l.filter((t) => t.type === 'Double star').length >= 2 },
  { id: 'half', name: 'Halfway There', desc: 'Log half the atlas', test: (l, n) => l.length >= Math.ceil(n / 2) },
  { id: 'complete', name: 'Atlas Complete', desc: 'Log every object in the atlas', test: (l, n) => l.length >= n },
];
