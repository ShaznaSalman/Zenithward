/**
 * Event cards for the home page and the Sky calendar: live countdowns, visibility from your location,
 * a reminder bell (browser notification) and "Add to calendar" (.ics with alarms).
 */
import { skyEvents, type SkyEvent } from '../lib/events';
import { getLocation } from '../lib/location';
import { LEADS, addReminder, removeReminders, remindersFor, icsCalendar, icsHref, ensurePermission } from '../lib/reminders';
import { iconSvg } from '../lib/icons';

export const KIND_LABEL: Record<SkyEvent['kind'], string> = {
  meteor: 'Meteor shower', moon: 'Moon', eclipse: 'Eclipse', planet: 'Planet', season: 'Season', iss: 'ISS', custom: 'Event',
};
const KIND_ICON: Record<SkyEvent['kind'], string> = {
  meteor: 'meteor', moon: 'moon', eclipse: 'sun', planet: 'planet', season: 'clock', iss: 'satellite', custom: 'calendar',
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** The icon for an event: the planet itself for planet events and Moon–planet pairings. */
const PLANET_NAMES = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
function iconFor(ev: SkyEvent) {
  const p = PLANET_NAMES.find((n) => ev.title.includes(n));
  return p && (ev.kind === 'planet' || ev.kind === 'moon') ? p.toLowerCase() : KIND_ICON[ev.kind];
}

/** "in 14 days", "tomorrow", "in 3 h 20 min", "tonight", "happening now"… */
export function countdown(ev: SkyEvent, now = new Date()) {
  const ms = ev.time.valueOf() - now.valueOf();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).valueOf();
  const days = Math.round((startOfDay(ev.time) - startOfDay(now)) / 86_400_000);
  if (ms < 0 && ms > -6 * 3600e3) return 'happening now';
  if (ms < 0) return days === 0 ? 'earlier today' : 'just passed';
  if (ms < 3600e3) return `in ${Math.max(1, Math.round(ms / 60_000))} min`;
  if (days === 0) return ev.timed ? `in ${Math.floor(ms / 3600e3)} h ${Math.round((ms % 3600e3) / 60_000)} min` : 'today';
  if (days === 1) return 'tomorrow';
  if (days < 45) return `in ${days} days`;
  return `in ${Math.round(days / 30.4)} months`;
}

/** The next visible ISS pass (from the same calculation as the sky bar), as an event. */
export async function issEvent(): Promise<SkyEvent | null> {
  const { nextIssPass } = await import('./sky-now');
  const loc = getLocation();
  const p = await nextIssPass(loc.lat, loc.lon);
  if (!p?.at) return null;
  return {
    id: `iss-${p.at.toISOString().slice(0, 16)}`,
    kind: 'iss',
    title: 'ISS visible pass',
    time: p.at,
    timed: true,
    detail: `The International Space Station crosses your sky ${p.value.replace(/^.*? from/, 'from')}${p.hint ? ` (${p.hint.replace(/^in [^·]*· /, '')})` : ''}. It looks like a bright, steady star moving across the sky for a few minutes.`,
  };
}

export function eventsFor(days: number) {
  const loc = getLocation();
  return skyEvents(new Date(Date.now() - 6 * 3600e3), days, { lat: loc.lat, lon: loc.lon });
}

export function cardHtml(ev: SkyEvent, { compact = false } = {}) {
  const t = ev.time;
  const on = remindersFor(ev.id).length > 0;
  const when = ev.timed
    ? t.toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : t.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  return `
  <li class="ev" data-kind="${ev.kind}" data-id="${esc(ev.id)}" data-tone="${ev.note?.tone ?? ''}">
    <div class="ev-date" aria-hidden="true"><span class="ev-d">${t.getDate()}</span><span class="ev-m">${t.toLocaleDateString([], { month: 'short' })}</span></div>
    <div class="ev-body">
      <p class="ev-meta"><span class="ev-kind">${iconSvg(iconFor(ev), 13)}${KIND_LABEL[ev.kind]}</span><span class="ev-count" data-count>${countdown(ev)}</span><span class="ev-when">${when}</span></p>
      <h3>${esc(ev.title)}</h3>
      ${compact ? '' : `<p class="ev-detail">${esc(ev.detail)}</p>`}
      ${ev.note ? `<p class="ev-note">${esc(ev.note.text)}</p>` : ''}
    </div>
    <div class="ev-actions">
      <button type="button" class="ev-bell${on ? ' is-on' : ''}" aria-haspopup="true" aria-expanded="false" title="${on ? 'Reminder set' : 'Remind me'}" aria-label="${on ? 'Reminder set: change' : 'Remind me'}">${iconSvg(on ? 'bellOn' : 'bell', 18)}</button>
      <div class="ev-menu" role="menu" hidden></div>
    </div>
  </li>`;
}

/** Wire up bells, menus and live countdowns inside a list. */
export function enhance(list: HTMLElement, events: SkyEvent[]) {
  const byId = new Map(events.map((e) => [e.id, e]));

  const menuHtml = (ev: SkyEvent) => {
    const set = new Set(remindersFor(ev.id).map((r) => Number(r.id.split('@')[1])));
    const leads = LEADS.filter((l) => ev.time.valueOf() - l.min * 60_000 > Date.now());
    const ics = icsCalendar([ev], ev.title, location.origin + '/events/');
    const perm = 'Notification' in window ? Notification.permission : 'unsupported';
    return `
      <p class="ev-menu-title">Remind me</p>
      ${leads.map((l) => `<button type="button" role="menuitemcheckbox" aria-checked="${set.has(l.min)}" data-lead="${l.min}">${l.label}</button>`).join('') || '<p class="ev-menu-note">Too soon for a reminder.</p>'}
      ${perm === 'denied' ? '<p class="ev-menu-note">Notifications are blocked for this site, so reminders will show as a banner when you next visit. The calendar option below always works.</p>' : ''}
      <a class="ev-ics" role="menuitem" href="${icsHref(ics)}" download="${ev.id}.ics">${iconSvg('calendar', 15)} Add to my calendar</a>
      ${set.size ? '<button type="button" class="ev-clear" data-clear>Remove reminders</button>' : ''}`;
  };

  const refreshBell = (li: HTMLElement, ev: SkyEvent) => {
    const on = remindersFor(ev.id).length > 0;
    const bell = li.querySelector<HTMLButtonElement>('.ev-bell')!;
    bell.classList.toggle('is-on', on);
    bell.innerHTML = iconSvg(on ? 'bellOn' : 'bell', 18);
    bell.title = on ? 'Reminder set' : 'Remind me';
  };

  const closeAll = (except?: Element) =>
    list.querySelectorAll<HTMLElement>('.ev-menu:not([hidden])').forEach((m) => {
      if (m === except) return;
      m.hidden = true;
      m.previousElementSibling?.setAttribute('aria-expanded', 'false');
    });

  list.addEventListener('click', async (e) => {
    const target = e.target as HTMLElement;
    const li = target.closest<HTMLElement>('.ev');
    if (!li) return;
    const ev = byId.get(li.dataset.id!);
    if (!ev) return;
    const menu = li.querySelector<HTMLElement>('.ev-menu')!;
    if (target.closest('.ev-bell')) {
      const open = menu.hidden;
      closeAll();
      if (open) {
        menu.innerHTML = menuHtml(ev);
        menu.hidden = false;
        li.querySelector('.ev-bell')!.setAttribute('aria-expanded', 'true');
      }
      return;
    }
    const leadBtn = target.closest<HTMLElement>('[data-lead]');
    if (leadBtn) {
      const lead = Number(leadBtn.dataset.lead);
      if (leadBtn.getAttribute('aria-checked') === 'true') {
        // remove just this one: re-add the others
        const others = remindersFor(ev.id).map((r) => Number(r.id.split('@')[1])).filter((m) => m !== lead);
        await removeReminders(ev.id);
        for (const m of others) await addReminder(ev, m);
      } else {
        await addReminder(ev, lead);
      }
      menu.innerHTML = menuHtml(ev);
      refreshBell(li, ev);
      return;
    }
    if (target.closest('[data-clear]')) {
      await removeReminders(ev.id);
      menu.innerHTML = menuHtml(ev);
      refreshBell(li, ev);
    }
  });
  const outside = (e: MouseEvent) => { if (!list.contains(e.target as Node)) closeAll(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeAll(); };
  document.addEventListener('click', outside);
  document.addEventListener('keydown', onKey);

  // live countdowns
  const tick = () =>
    list.querySelectorAll<HTMLElement>('.ev').forEach((li) => {
      const ev = byId.get(li.dataset.id!);
      if (ev) li.querySelector('[data-count]')!.textContent = countdown(ev);
    });
  const timer = window.setInterval(tick, 30_000);
  return () => {
    clearInterval(timer);
    document.removeEventListener('click', outside);
    document.removeEventListener('keydown', onKey);
  };
}

export { ensurePermission };
