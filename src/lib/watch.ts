/**
 * "Tell me if it clears tonight": a one-night watch on the cloud forecast.
 *
 * The page knows tonight's usable time (dark, and the Moon not in the way) and saves those 15-minute
 * slots with the location. Whenever the verdict is recalculated (every 15 minutes while the site is
 * open) and, where the browser allows, when the service worker wakes in the background, the latest
 * forecast is checked against those slots. Once there's a clear stretch of at least 2 hours still to
 * come, it notifies once and the watch ends. It also ends at sunrise.
 */
import { notifyNow, registerBackgroundCheck, ensurePermission } from './reminders';

export interface Watch {
  lat: number;
  lon: number;
  /** start times (ms) of tonight's usable 15-minute slots */
  slots: number[];
  /** sunrise: the watch ends then */
  until: number;
  notified?: boolean;
}

const KEY = 'sky-watch';
const CACHE = 'sky-reminders';
const URL_ = '/__watch.json';

export function getWatch(): Watch | null {
  try {
    const w: Watch | null = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return w && w.until > Date.now() ? w : null;
  } catch {
    return null;
  }
}

async function store(w: Watch | null) {
  try { w ? localStorage.setItem(KEY, JSON.stringify(w)) : localStorage.removeItem(KEY); } catch {}
  try {
    const c = await caches.open(CACHE);
    if (w) await c.put(URL_, new Response(JSON.stringify(w), { headers: { 'Content-Type': 'application/json' } }));
    else await c.delete(URL_);
  } catch {}
}

export async function startWatch(w: Omit<Watch, 'notified'>) {
  await store({ ...w, notified: false });
  await ensurePermission();
  await registerBackgroundCheck();
}
export const stopWatch = () => store(null);

const SLOT = 15 * 60_000;
export const CLEAR = 40; // % cloud

/** Longest unbroken run of usable slots, still to come, with cloud under 40%. */
export function clearRun(slots: number[], cloudAt: (ms: number) => number | null | undefined) {
  let best: { start: Date; end: Date; hours: number } | null = null;
  let runStart = -1, last = -1;
  const close = () => {
    if (runStart < 0) return;
    const end = last + SLOT;
    const hours = (end - Math.max(runStart, Date.now())) / 3600e3;
    if (end > Date.now() && (!best || hours > best.hours)) best = { start: new Date(Math.max(runStart, Date.now())), end: new Date(end), hours };
    runStart = -1;
  };
  for (const s of slots) {
    const c = cloudAt(s);
    const ok = c != null && c < CLEAR;
    if (ok && runStart >= 0 && s - last === SLOT) last = s;
    else { close(); if (ok) { runStart = s; last = s; } }
  }
  close();
  return best as { start: Date; end: Date; hours: number } | null;
}

/** From any page: fetch the latest forecast for the watched place and check it (no astronomy needed). */
export async function checkWatchForecast() {
  const w = getWatch();
  if (!w || w.notified) return;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${w.lat.toFixed(2)}&longitude=${w.lon.toFixed(2)}&hourly=cloud_cover&forecast_days=2&timezone=GMT`;
    const j = await (await fetch(url)).json();
    const hours = new Map<number, number>(j.hourly.time.map((t: string, i: number) => [Date.parse(`${t}Z`), j.hourly.cloud_cover[i]]));
    await checkWatch(clearRun(w.slots, (ms) => hours.get(Math.floor(ms / 3600e3) * 3600e3)));
  } catch {}
}

/** Called after each recalculation with tonight's best clear stretch still to come. */
export async function checkWatch(clearRun: { start: Date; end: Date; hours: number } | null) {
  const w = getWatch();
  if (!w || w.notified || !clearRun || clearRun.hours < 2 || clearRun.end.valueOf() < Date.now()) return false;
  const t = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  await notifyNow({
    id: 'watch',
    title: 'Tonight is clearing up',
    body: `The forecast now shows a clear spell from ${t(clearRun.start)} to ${t(clearRun.end)}. Good luck out there!`,
    url: '/#tonight',
  });
  await store({ ...w, notified: true });
  return true;
}
