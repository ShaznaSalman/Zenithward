/**
 * The sky calendar as an iCalendar feed (/events.ics) that calendar apps can subscribe to.
 * Generated at build time for the next 18 months; every rebuild extends it. Times are UTC, so each
 * calendar shows them in its own time zone. Each event alerts a day and an hour before.
 */
import type { APIRoute } from 'astro';
import { skyEvents } from '../lib/events';
import { icsCalendar } from '../lib/reminders';

export const GET: APIRoute = ({ site }) => {
  const events = skyEvents(new Date(), 548).map((e) => ({ ...e, timed: true }));
  const body = icsCalendar(events, 'Zenithward: sky calendar', site ? new URL('/events/', site).href : undefined);
  return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
};
