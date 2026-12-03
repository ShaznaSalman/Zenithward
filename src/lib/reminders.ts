/**
 * Event reminders for a static site (there is no server to send push messages), so:
 *
 * 1. Calendar export (.ics with an alarm): the dependable way. The phone's calendar app reminds
 *    you even when the site is closed. Offered on every event.
 * 2. Browser notifications: reminders are saved in this browser and fire when they're due while any
 *    page of the site is open. On browsers that support Periodic Background Sync (Chrome/Edge with the
 *    site installed as an app) the service worker also checks in the background.
 *    While the site is open (or permission isn't given) it shows as Zenithward's own notification card
 *    instead, since system notifications always carry the site's address.
 */
import { toast } from './ui';

export interface Reminder {
  /** event id + lead, e.g. "meteor-GEM-2026@1440" */
  id: string;
  eventId: string;
  title: string;
  body: string;
  url: string;
  /** when the event happens (ms) */
  eventAt: number;
  /** when to remind (ms) */
  fireAt: number;
  fired?: boolean;
}

const KEY = 'sky-reminders';
const CACHE = 'sky-reminders';
const CACHE_URL = '/__reminders.json';

export const LEADS = [
  { min: 1440, label: '1 day before' },
  { min: 180, label: '3 hours before' },
  { min: 60, label: '1 hour before' },
  { min: 0, label: 'At the time' },
];

export function listReminders(): Reminder[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}

async function save(list: Reminder[]) {
  // drop reminders for events more than a day in the past
  const keep = list.filter((r) => r.eventAt > Date.now() - 86_400_000);
  try { localStorage.setItem(KEY, JSON.stringify(keep)); } catch {}
  // mirror for the service worker, which can't read localStorage
  try {
    const c = await caches.open(CACHE);
    await c.put(CACHE_URL, new Response(JSON.stringify(keep), { headers: { 'Content-Type': 'application/json' } }));
  } catch {}
  dispatchEvent(new CustomEvent('reminders-changed'));
}

export const remindersFor = (eventId: string) => listReminders().filter((r) => r.eventId === eventId && !r.fired);

export async function addReminder(ev: { id: string; title: string; time: Date; detail?: string }, leadMin: number, url = '/events/') {
  const list = listReminders().filter((r) => r.id !== `${ev.id}@${leadMin}`);
  const fireAt = ev.time.valueOf() - leadMin * 60_000;
  const lead = LEADS.find((l) => l.min === leadMin)?.label.toLowerCase() ?? '';
  list.push({
    id: `${ev.id}@${leadMin}`,
    eventId: ev.id,
    title: leadMin === 0 ? `Now: ${ev.title}` : `${ev.title} (${lead.replace(' before', '')} to go)`,
    body: ev.detail ?? '',
    url,
    eventAt: ev.time.valueOf(),
    fireAt,
  });
  await save(list);
  await ensurePermission();
  registerBackgroundCheck();
  scheduleTimers();
}

export async function removeReminders(eventId: string) {
  await save(listReminders().filter((r) => r.eventId !== eventId));
  scheduleTimers();
}

export async function ensurePermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'default') {
    try { return await Notification.requestPermission(); } catch { return Notification.permission; }
  }
  return Notification.permission;
}

/** Cards on screen right now, so a reminder isn't shown twice on one page. */
const showing = new Set<string>();

async function markFired(ids: string[]) {
  if (!ids.length) return;
  // re-read the list: it may have changed while a notification was being sent
  await save(listReminders().map((r) => (ids.includes(r.id) ? { ...r, fired: true } : r)));
}

function showCard(r: Reminder) {
  showing.add(r.id);
  toast({
    title: r.title, body: r.body, url: r.url, label: r.eventId === 'watch' ? 'Sky watch' : 'Reminder',
    onClose: () => { showing.delete(r.id); markFired([r.id]); },
  });
}

/**
 * On the page, show Zenithward's own card. It only counts as delivered once the visitor closes it or
 * opens its details, so changing page doesn't lose it. System notifications always carry the site's
 * address, so they're only used when the tab is in the background. Returns true if one was sent.
 */
async function notify(r: Reminder): Promise<boolean> {
  if (document.visibilityState === 'hidden' && 'Notification' in window && Notification.permission === 'granted') {
    const opts: NotificationOptions = { body: r.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: r.id, data: { url: r.url } };
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) await reg.showNotification(r.title, opts);
      else new Notification(r.title, opts);
      return true;
    } catch {}
  }
  showCard(r);
  return false;
}

/** Deliver a one-off notification now. */
export async function notifyNow(n: { id: string; title: string; body: string; url: string }) {
  const now = Date.now();
  await save([...listReminders().filter((r) => r.id !== n.id), { ...n, eventId: n.id, eventAt: now, fireAt: now }]);
  await checkDue();
}

/** Deliver anything that's due. Called on every page load and while the page stays open. */
export async function checkDue() {
  const done: string[] = [];
  // pick up reminders the service worker already delivered in the background
  try {
    const res = await (await caches.open(CACHE)).match(CACHE_URL);
    if (res) done.push(...((await res.json()) as Reminder[]).filter((r) => r.fired).map((r) => r.id));
  } catch {}
  const now = Date.now();
  for (const r of listReminders()) {
    if (r.fired || done.includes(r.id) || showing.has(r.id) || r.fireAt > now) continue;
    // skip reminders that are long stale (the event itself is over)
    if (r.eventAt <= now - 6 * 3600e3 || (await notify(r))) done.push(r.id);
  }
  const pending = listReminders().filter((r) => !r.fired && done.includes(r.id)).map((r) => r.id);
  await markFired(pending);
}

let timers: number[] = [];
/** Precise timers for anything due while this page is open (within the next 24 h). */
export function scheduleTimers() {
  timers.forEach(clearTimeout);
  timers = listReminders()
    .filter((r) => !r.fired && r.fireAt > Date.now() && r.fireAt - Date.now() < 86_400_000)
    .map((r) => window.setTimeout(checkDue, r.fireAt - Date.now() + 500));
}

/** Ask the browser to wake the service worker periodically (Chromium, installed app only). */
export async function registerBackgroundCheck() {
  try {
    // getRegistration() resolves straight away (undefined when there is no service worker, e.g. in dev);
    // .ready would wait forever
    const reg = await navigator.serviceWorker?.getRegistration();
    const ps = (reg as unknown as { periodicSync?: { register: (tag: string, o: { minInterval: number }) => Promise<void> } })?.periodicSync;
    if (!ps) return;
    const status = await navigator.permissions.query({ name: 'periodic-background-sync' as PermissionName });
    if (status.state === 'granted') await ps.register('sky-reminders', { minInterval: 60 * 60 * 1000 });
  } catch {}
}

/* ---------------- calendar export ---------------- */
const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');

/** One VEVENT, with alarms at the given lead times (minutes). */
export function icsEvent(ev: { id: string; title: string; time: Date; timed: boolean; detail: string }, leads: number[] = [1440, 60], url?: string) {
  const lines = [
    'BEGIN:VEVENT',
    `UID:${ev.id}@zenithward`,
    `DTSTAMP:${icsDate(new Date())}`,
  ];
  if (ev.timed) {
    lines.push(`DTSTART:${icsDate(ev.time)}`, `DTEND:${icsDate(new Date(ev.time.valueOf() + 3600e3))}`);
  } else {
    // a date-only event on the local calendar day
    const d = ev.time;
    const day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    const nday = `${next.getFullYear()}${String(next.getMonth() + 1).padStart(2, '0')}${String(next.getDate()).padStart(2, '0')}`;
    lines.push(`DTSTART;VALUE=DATE:${day}`, `DTEND;VALUE=DATE:${nday}`);
  }
  lines.push(`SUMMARY:${icsText(ev.title)}`, `DESCRIPTION:${icsText(ev.detail)}`);
  if (url) lines.push(`URL:${url}`);
  for (const m of leads) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(ev.title)}`, `TRIGGER:-PT${m}M`, 'END:VALARM');
  lines.push('END:VEVENT');
  return lines;
}

export function icsCalendar(events: Parameters<typeof icsEvent>[0][], name = 'Zenithward: sky calendar', url?: string) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Zenithward//Sky calendar//EN', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${icsText(name)}`, 'REFRESH-INTERVAL;VALUE=DURATION:P1D', 'X-PUBLISHED-TTL:P1D'];
  for (const e of events) lines.push(...icsEvent(e, [1440, 60], url));
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export const icsHref = (body: string) => `data:text/calendar;charset=utf-8,${encodeURIComponent(body)}`;
