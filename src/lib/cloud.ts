/**
 * Observer accounts with Supabase: sign in by email link or Google, and keep the nickname, pixel
 * avatar, sky passport, roadmap and lesson progress in sync across devices.
 *
 * Off unless PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY are set (see .env.example); then the
 * site behaves exactly as before, saving in the browser only. The Supabase library is loaded only
 * when accounts are configured. Data lives in the `observers` table (supabase/schema.sql), where
 * Row Level Security limits each person to their own row.
 *
 * Merging (on sign-in and on every sync), so nothing is lost when a device was used signed-out:
 *   - passport stamps: every object from either side, keeping the earliest date
 *   - roadmap stages and lessons: everything completed on either side
 *   - nickname, avatar, holder name, passport number: the account's, if it has them
 */
import type { SupabaseClient, User } from '@supabase/supabase-js';

const URL_ = import.meta.env.PUBLIC_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string | undefined;
export const cloudEnabled = Boolean(URL_ && KEY);

let client: SupabaseClient | null = null;
async function sb() {
  if (!cloudEnabled) throw new Error('Accounts are not set up on this site.');
  if (!client) {
    const { createClient } = await import('@supabase/supabase-js');
    client = createClient(URL_!, KEY!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } });
  }
  return client;
}

/* ---------- auth ---------- */
export async function currentUser(): Promise<User | null> {
  if (!cloudEnabled) return null;
  const { data } = await (await sb()).auth.getSession();
  return data.session?.user ?? null;
}

const back = () => `${location.origin}${location.pathname}`;
export async function signInWithEmail(email: string) {
  const { error } = await (await sb()).auth.signInWithOtp({ email, options: { emailRedirectTo: back() } });
  if (error) throw error;
}
export async function signInWithGoogle() {
  const { error } = await (await sb()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back() } });
  if (error) throw error;
}
export async function signOut() {
  await (await sb()).auth.signOut();
  status({ state: 'signed-out' });
}

/* ---------- the data that syncs ---------- */
type Entry = { date: string };
export interface Synced {
  profile: { nick: string; avatar: unknown; created: string } | null;
  passport: Record<string, Entry>;
  roadmap: string[];
  lessons: string[];
  holder: string;
  passportNo: string;
}
interface Row {
  id: string;
  nick: string | null;
  avatar: unknown;
  passport: Record<string, Entry> | null;
  roadmap: string[] | null;
  lessons: string[] | null;
  holder: string | null;
  passport_no: string | null;
  created_at?: string;
}

const ls = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v == null ? d : (JSON.parse(v) as T); } catch { return d; } },
  str(k: string) { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch {} },
};

export function readLocal(): Synced {
  return {
    profile: ls.get('zw-profile', null),
    passport: ls.get('sky-passport', {}),
    roadmap: ls.get('roadmap-done', []),
    lessons: ls.get('lessons-done', []),
    holder: ls.str('passport-holder'),
    passportNo: ls.str('passport-no'),
  };
}

let applying = false;
function writeLocal(d: Synced) {
  applying = true;
  if (d.profile) ls.set('zw-profile', d.profile);
  ls.set('sky-passport', d.passport);
  ls.set('roadmap-done', d.roadmap);
  ls.set('lessons-done', d.lessons);
  if (d.holder) ls.set('passport-holder', d.holder);
  if (d.passportNo) ls.set('passport-no', d.passportNo);
  // let the page redraw (header, greeting, passport…)
  dispatchEvent(new CustomEvent('profile-change'));
  dispatchEvent(new CustomEvent('passport:change'));
  applying = false;
}

/** Combine a device's data with the account's (see the rules at the top). */
export function merge(local: Synced, remote: Row | null): Synced {
  if (!remote) return local;
  const passport: Record<string, Entry> = { ...(remote.passport ?? {}) };
  for (const [id, e] of Object.entries(local.passport)) {
    if (!passport[id] || e.date < passport[id].date) passport[id] = e;
  }
  const union = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])];
  const profile =
    remote.nick && remote.avatar
      ? { nick: remote.nick, avatar: remote.avatar, created: local.profile?.created ?? remote.created_at ?? new Date().toISOString() }
      : local.profile;
  return {
    profile,
    passport,
    roadmap: union(remote.roadmap ?? [], local.roadmap),
    lessons: union(remote.lessons ?? [], local.lessons),
    holder: remote.holder || local.holder,
    passportNo: remote.passport_no || local.passportNo,
  };
}

const toRow = (id: string, d: Synced) => ({
  id,
  nick: d.profile?.nick ?? null,
  avatar: d.profile?.avatar ?? null,
  passport: d.passport,
  roadmap: d.roadmap,
  lessons: d.lessons,
  holder: d.holder || null,
  passport_no: d.passportNo || null,
  updated_at: new Date().toISOString(),
});

const fromRow = (r: Row): Synced => ({
  profile: r.nick && r.avatar ? { nick: r.nick, avatar: r.avatar, created: '' } : null,
  passport: r.passport ?? {},
  roadmap: r.roadmap ?? [],
  lessons: r.lessons ?? [],
  holder: r.holder ?? '',
  passportNo: r.passport_no ?? '',
});
/** A canonical string for "is this the same data?" (ignores order and local-only fields). */
const comparable = (d: Synced) =>
  JSON.stringify({
    nick: d.profile?.nick ?? null,
    avatar: d.profile?.avatar ?? null,
    passport: Object.keys(d.passport).sort().map((k) => [k, d.passport[k].date]),
    roadmap: [...d.roadmap].sort(),
    lessons: [...d.lessons].sort(),
    holder: d.holder || '',
    passportNo: d.passportNo || '',
  });

/* ---------- status, for the UI ---------- */
export type CloudStatus = { state: 'off' | 'signed-out' | 'syncing' | 'synced' | 'error'; email?: string; at?: number; message?: string };
let last: CloudStatus = { state: cloudEnabled ? 'signed-out' : 'off' };
function status(s: CloudStatus) {
  last = s;
  dispatchEvent(new CustomEvent('cloud-status', { detail: s }));
}
export const cloudStatus = () => last;

/* ---------- syncing ---------- */
let lastPushed = '';
let busy = false;

/** Pull the account's data, merge with this device, save both ways. */
export async function syncNow() {
  const user = await currentUser();
  if (!user) return status({ state: 'signed-out' });
  if (busy) return;
  busy = true;
  status({ state: 'syncing', email: user.email });
  try {
    const db = await sb();
    const { data: row, error } = await db.from('observers').select('*').eq('id', user.id).maybeSingle();
    if (error) throw error;
    const local = readLocal();
    const merged = merge(local, row as Row | null);
    if (JSON.stringify(merged) !== JSON.stringify(local)) writeLocal(merged);
    // upload only if the account doesn't already hold exactly this
    if (!row || comparable(fromRow(row as Row)) !== comparable(merged)) {
      const { error: upErr } = await db.from('observers').upsert(toRow(user.id, merged));
      if (upErr) throw upErr;
    }
    lastPushed = JSON.stringify(merged);
    status({ state: 'synced', email: user.email, at: Date.now() });
  } catch (e) {
    status({ state: 'error', email: user.email, message: (e as Error).message });
  } finally {
    busy = false;
  }
}

/** Push local changes (debounced) after anything that changes progress. */
let timer = 0;
function schedulePush() {
  if (applying) return;
  clearTimeout(timer);
  timer = window.setTimeout(async () => {
    if (JSON.stringify(readLocal()) !== lastPushed) await syncNow();
  }, 1500);
}

let started = false;
/** Called once per page by BaseLayout when accounts are configured. */
export async function startSync() {
  if (!cloudEnabled || started) return;
  started = true;
  const db = await sb();
  db.auth.onAuthStateChange((event, session) => {
    if (session && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) syncNow();
    if (event === 'SIGNED_OUT') status({ state: 'signed-out' });
  });
  for (const ev of ['profile-change', 'passport:change', 'roadmap-change', 'lessons-change']) addEventListener(ev, schedulePush);
  addEventListener('storage', schedulePush);
  // roadmap and lesson pages save straight to localStorage: catch those changes too
  setInterval(() => { if (JSON.stringify(readLocal()) !== lastPushed && last.state === 'synced') schedulePush(); }, 15_000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && last.state === 'synced' && JSON.stringify(readLocal()) !== lastPushed) syncNow();
    if (!document.hidden && last.state === 'synced') syncNow(); // pick up changes made on other devices
  });
}
