/**
 * The observer profile: a nickname and a pixel avatar, kept in this browser (there are no accounts).
 * Visitors without one are guests, with a friendly generated callsign until they make an ID.
 */
import type { Avatar } from './avatars';

export interface Profile { nick: string; avatar: Avatar; created: string }

const KEY = 'zw-profile';
const GUEST_KEY = 'zw-guest';

export function getProfile(): Profile | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return p && typeof p.nick === 'string' && p.nick.trim() && p.avatar ? p : null;
  } catch {
    return null;
  }
}

export function saveProfile(nick: string, avatar: Avatar) {
  const prev = getProfile();
  const p: Profile = { nick: nick.trim().slice(0, 18), avatar, created: prev?.created ?? new Date().toISOString() };
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {}
  dispatchEvent(new CustomEvent('profile-change'));
  return p;
}

export function clearProfile() {
  try { localStorage.removeItem(KEY); } catch {}
  dispatchEvent(new CustomEvent('profile-change'));
}

const ADJ = ['Quiet', 'Curious', 'Wandering', 'Midnight', 'Drifting', 'Silver', 'Starlit', 'Patient', 'Distant', 'Bright', 'Dusky', 'Velvet'];
const NOUN = ['Comet', 'Nebula', 'Meteor', 'Pulsar', 'Quasar', 'Lantern', 'Orbit', 'Nova', 'Satellite', 'Aurora', 'Eclipse', 'Zenith'];

/** A guest callsign like "Quiet Comet 42", made once per browser. */
export function guestName(): string {
  try {
    const g = localStorage.getItem(GUEST_KEY);
    if (g) return g;
  } catch {}
  const pick = (a: string[]) => a[(Math.random() * a.length) | 0];
  const name = `${pick(ADJ)} ${pick(NOUN)} ${10 + ((Math.random() * 89) | 0)}`;
  try { localStorage.setItem(GUEST_KEY, name); } catch {}
  return name;
}

/* "Decoding" text, the same cyber effect as the site's animated headings */
const GLYPHS = '01010110<>/\\|[]{}#%&*+=_-~^:;░▒▓█ΔΣΞΩλ';
export function decode(el: HTMLElement, text: string, ms = 700) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = text; return; }
  const order = [...text].map((_, i) => i / text.length + Math.random() * 0.35);
  const start = performance.now();
  el.classList.add('is-decoding');
  const step = (now: number) => {
    const t = (now - start) / ms;
    el.textContent = [...text].map((ch, i) => (ch === ' ' || t >= order[i] ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');
    if (t < 1.35) requestAnimationFrame(step);
    else { el.textContent = text; el.classList.remove('is-decoding'); }
  };
  requestAnimationFrame(step);
}
