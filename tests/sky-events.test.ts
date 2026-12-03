import { describe, expect, it } from 'vitest';
import { skyEvents } from '../src/lib/events';

const HOUR = 3_600_000;
const year = skyEvents(new Date('2026-07-25T00:00Z'), 240);

describe('sky calendar matches published times', () => {
  // [event id prefix, published time in UTC, allowed difference in hours]
  it.each([
    ['eclipse-solar-20260812', '2026-08-12T17:46Z', 0.1],
    ['eclipse-lunar-20260828', '2026-08-28T04:13Z', 0.1],
    ['season-20260923', '2026-09-23T00:05Z', 0.1],
    ['season-20261221', '2026-12-21T20:50Z', 0.1],
    ['moon-full-20261224', '2026-12-24T01:28Z', 0.1],
    ['planet-opp-Saturn', '2026-10-04T12:00Z', 24],
    ['planet-opp-Mars', '2027-02-19T16:00Z', 24],
    ['meteor-PER-2026', '2026-08-13T02:00Z', 12],
    ['meteor-GEM-2026', '2026-12-14T13:00Z', 12],
  ])('%s', (id, published, hours) => {
    const ev = year.find((e) => e.id.startsWith(id));
    expect(ev, `${id} is missing`).toBeDefined();
    expect(Math.abs(ev!.time.valueOf() - Date.parse(published)) / HOUR).toBeLessThanOrEqual(hours);
  });
});

it('still lists a meteor shower when the calendar starts just before its peak', () => {
  // astronomy-engine's search skips a year when it starts within ~2.5 days of the peak
  for (const day of ['10', '11', '12', '13', '14']) {
    const ids = skyEvents(new Date(`2026-12-${day}T00:00Z`), 14).map((e) => e.id);
    expect(ids, `starting 2026-12-${day}`).toContain('meteor-GEM-2026');
  }
});

it('gives every event a unique id, in date order', () => {
  expect(new Set(year.map((e) => e.id)).size).toBe(year.length);
  expect(year.map((e) => e.time.valueOf())).toEqual(year.map((e) => e.time.valueOf()).sort((a, b) => a - b));
});

it('knows what can be seen from Kurunegala', () => {
  const events = skyEvents(new Date('2026-08-01T00:00Z'), 30, { lat: 7.49, lon: 80.36 });
  // the 12 August 2026 eclipse crosses Greenland, Iceland and Spain, not Sri Lanka
  expect(events.find((e) => e.id === 'eclipse-solar-20260812')?.note?.tone).toBe('none');
});
