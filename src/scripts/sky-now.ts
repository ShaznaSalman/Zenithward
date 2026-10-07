/**
 * "What's overhead" calculations for the sky bar under the header.
 * Sun, Moon and planets come from astronomy-engine (accurate to well under a minute);
 * the ISS is propagated from CelesTrak's latest orbital elements with satellite.js.
 */
import { Body, Observer, SearchRiseSet, SearchAltitude, Equator, Horizon, Illumination, GeoVector } from 'astronomy-engine';
import { showersTonight } from '../lib/events';
import { twoline2satrec, propagate, gstime, eciToEcf, ecfToLookAngles, degreesToRadians } from 'satellite.js';

export type SkyItem = { icon: string; label: string; value: string; hint?: string; /** when it happens, for the night timeline */ at?: Date; /** name for that moment, if it differs from the label */ atLabel?: string };

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const compass = (az: number) => COMPASS[Math.round((((az % 360) + 360) % 360) / 45) % 8];
const hhmm = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const dayTime = (d: Date, now: Date) =>
  d.toDateString() === now.toDateString() ? hhmm(d) : `${d.toLocaleDateString([], { weekday: 'short' })} ${hhmm(d)}`;
const inTime = (d: Date, now: Date) => {
  const m = Math.round((d.valueOf() - now.valueOf()) / 60000);
  if (m < 60) return `in ${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `in ${h}h ${m % 60}m` : `in ${Math.round(h / 24)} days`;
};

function altAz(body: Body, date: Date, obs: Observer) {
  const eq = Equator(body, date, obs, true, true);
  const hor = Horizon(date, obs, eq.ra, eq.dec, 'normal');
  return { alt: hor.altitude, az: hor.azimuth };
}

export function skyNow(lat: number, lon: number, now = new Date()): SkyItem[] {
  const obs = new Observer(lat, lon, 0);
  const items: SkyItem[] = [];
  const sun = altAz(Body.Sun, now, obs);

  // Sun / darkness
  if (sun.alt > -0.8) {
    const set = SearchRiseSet(Body.Sun, obs, -1, now, 1);
    if (set) items.push({ icon: 'sun', label: 'Sunset', value: hhmm(set.date), hint: inTime(set.date, now), at: set.date });
  }
  if (sun.alt > -18) {
    const dark = SearchAltitude(Body.Sun, obs, -1, now, 1, -18);
    if (dark) items.push({ icon: 'night', label: 'Fully dark', value: hhmm(dark.date), hint: inTime(dark.date, now), at: dark.date, atLabel: 'Fully dark' });
    else items.push({ icon: 'night', label: 'Darkness', value: 'never fully dark', hint: 'summer twilight all night' });
  } else {
    const dawn = SearchAltitude(Body.Sun, obs, +1, now, 1, -18);
    if (dawn) items.push({ icon: 'night', label: 'Dark until', value: hhmm(dawn.date), hint: inTime(dawn.date, now), at: dawn.date, atLabel: 'First light of dawn' });
  }

  // Moon
  const illum = Math.round(Illumination(Body.Moon, now).phase_fraction * 100);
  const moon = altAz(Body.Moon, now, obs);
  if (moon.alt > 0) {
    const ms = SearchRiseSet(Body.Moon, obs, -1, now, 1.2);
    items.push({ icon: 'moon', label: `Moon ${illum}%`, value: `up, ${Math.round(moon.alt)}° ${compass(moon.az)}`, hint: ms ? `sets ${hhmm(ms.date)}` : undefined, at: ms?.date, atLabel: 'Moonset' });
  } else {
    const mr = SearchRiseSet(Body.Moon, obs, +1, now, 1.2);
    items.push({ icon: 'moon', label: `Moon ${illum}%`, value: mr ? `rises ${hhmm(mr.date)}` : 'below horizon', hint: illum < 25 ? 'good for deep sky' : undefined, at: mr?.date, atLabel: 'Moonrise' });
  }

  // Bright planets for tonight: up now (in a darkish sky), already up when it gets dark, or rising
  // before dawn. During the day this looks ahead to the coming night.
  const win = nightWindow(lat, lon, now);
  const dusk = SearchAltitude(Body.Sun, obs, -1, win.start, 1, -6)?.date ?? win.start;
  const ref = now > dusk ? now : dusk;
  const planets: [Body, string][] = [[Body.Venus, 'Venus'], [Body.Jupiter, 'Jupiter'], [Body.Saturn, 'Saturn'], [Body.Mars, 'Mars']];
  for (const [body, name] of planets) {
    const icon = name.toLowerCase();
    const p = altAz(body, now, obs);
    if (p.alt > 5 && sun.alt < -6) {
      const set = SearchRiseSet(body, obs, -1, now, 1);
      items.push({ icon, label: name, value: `up, ${Math.round(p.alt)}° ${compass(p.az)}`, hint: set && set.date < win.end ? `sets ${hhmm(set.date)}` : undefined });
      continue;
    }
    const atDusk = altAz(body, ref, obs);
    if (atDusk.alt > 5) {
      const set = SearchRiseSet(body, obs, -1, ref, 1);
      items.push({ icon, label: name, value: `up after dusk in the ${compass(atDusk.az)}`, hint: set && set.date < win.end ? `sets ${hhmm(set.date)}` : 'up all night', at: ref, atLabel: `${name} visible from dusk` });
    } else {
      const r = SearchRiseSet(body, obs, +1, ref, 1);
      if (r && r.date < win.end) items.push({ icon, label: name, value: `rises ${hhmm(r.date)}`, hint: `in the ${compass(altAz(body, r.date, obs).az)}`, at: r.date, atLabel: `${name} rises` });
    }
  }
  return items;
}

/* ---------- meteor showers ---------- */
/** Showers active tonight, as sky-bar items placed at the best time to watch. */
export function meteorItems(lat: number, lon: number, now = new Date()): SkyItem[] {
  const win = nightWindow(lat, lon, now);
  return showersTonight({ lat, lon }, { start: win.start, end: win.end }).map((m) => {
    const d = Math.round(m.daysToPeak);
    const plural = (n: number) => (n === 1 ? '' : 's');
    const when =
      Math.abs(m.daysToPeak) < 0.75 ? 'peaks tonight' : d > 0 ? `active, peak in ${d} day${plural(d)}` : `active, peak was ${-d} day${plural(-d)} ago`;
    return {
      icon: 'meteor',
      label: m.name,
      value: when,
      hint:
        m.rate >= 1
          ? `up to ~${m.rate}/h around ${hhmm(m.best)}${m.moonUp && m.moonLit > 0.3 ? ' (moonlit)' : ''}`
          : `radiant ${Math.round(m.radiantAlt)}° up at ${hhmm(m.best)}`,
      at: m.best,
      atLabel: `${m.name}: best viewing`,
    };
  });
}

/* ---------- night timeline ---------- */
export type NightWindow = {
  /** sunset (tonight's, or the one that began the current night) */
  start: Date;
  /** the sunrise that ends it */
  end: Date;
  /** Sun altitude sampled every 10 minutes across the window, for shading twilight */
  sun: number[];
};

/**
 * Tonight from sunset to sunrise. During the day that's the coming night; at night, the current one.
 * Where the Sun doesn't set or rise (polar summer/winter), falls back to the next 12 hours.
 */
export function nightWindow(lat: number, lon: number, now = new Date()): NightWindow {
  const obs = new Observer(lat, lon, 0);
  const up = altAz(Body.Sun, now, obs).alt > -0.8;
  let start: Date | undefined, end: Date | undefined;
  if (up) {
    start = SearchRiseSet(Body.Sun, obs, -1, now, 1)?.date;
    end = start ? SearchRiseSet(Body.Sun, obs, +1, start, 1)?.date : undefined;
  } else {
    // the sunset that began this night: search forward from 18 h ago
    start = SearchRiseSet(Body.Sun, obs, -1, new Date(now.valueOf() - 18 * 3600e3), 1)?.date;
    end = SearchRiseSet(Body.Sun, obs, +1, now, 1)?.date;
  }
  if (!start || !end || end <= start) {
    start = now;
    end = new Date(now.valueOf() + 12 * 3600e3);
  }
  const sun: number[] = [];
  for (let t = start.valueOf(); t <= end.valueOf(); t += 10 * 60e3) sun.push(altAz(Body.Sun, new Date(t), obs).alt);
  return { start, end, sun };
}

/* ---------- ISS ---------- */
const TLE_URL = 'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE';
const EARTH_R = 6371;

async function getTle(): Promise<[string, string] | null> {
  try {
    const cached = JSON.parse(localStorage.getItem('iss-tle') ?? 'null');
    if (cached && Date.now() - cached.t < 12 * 3600e3) return cached.lines;
  } catch {}
  // Several sources, in order: CelesTrak (the reference), wheretheiss.at (a mirror of the same
  // elements), then a copy taken when the site was built. CelesTrak refuses (403) clients that
  // download too often, so one source failing shouldn't hide the ISS.
  const sources: (() => Promise<[string, string] | null>)[] = [
    async () => {
      const res = await fetch(TLE_URL);
      if (!res.ok) return null;
      const lines = (await res.text()).trim().split(/\r?\n/).map((l) => l.trim());
      const l1 = lines.find((l) => l.startsWith('1 '));
      const l2 = lines.find((l) => l.startsWith('2 '));
      return l1 && l2 ? [l1, l2] : null;
    },
    async () => {
      const res = await fetch('https://api.wheretheiss.at/v1/satellites/25544/tles');
      if (!res.ok) return null;
      const j = await res.json();
      return j.line1 && j.line2 ? [j.line1, j.line2] : null;
    },
    async () => {
      const res = await fetch('/iss-tle.json');
      if (!res.ok) return null;
      const j = await res.json();
      // elements more than 10 days old would put passes minutes out: don't use them
      return j.lines && Date.now() - j.t < 10 * 86_400_000 ? j.lines : null;
    },
  ];
  for (const src of sources) {
    try {
      const lines = await src();
      if (lines) {
        try { localStorage.setItem('iss-tle', JSON.stringify({ t: Date.now(), lines })); } catch {}
        return lines;
      }
    } catch {}
  }
  return null;
}

/** Next pass (within 5 days) where the ISS is >10° up, sunlit, and the observer's sky is dark (Sun < −6°). */
export async function nextIssPass(lat: number, lon: number, now = new Date()): Promise<SkyItem | null> {
  const tle = await getTle();
  if (!tle) return null;
  const sat = twoline2satrec(tle[0], tle[1]);
  const obsGd = { latitude: degreesToRadians(lat), longitude: degreesToRadians(lon), height: 0 };
  const obs = new Observer(lat, lon, 0);
  let best: { start: Date; maxEl: number; az: number } | null = null;

  for (let s = 0; s < 5 * 86400; s += 20) {
    const t = new Date(now.valueOf() + s * 1000);
    const pv = propagate(sat, t);
    if (!pv || typeof pv.position !== 'object' || !pv.position) continue;
    const look = ecfToLookAngles(obsGd, eciToEcf(pv.position, gstime(t)));
    const el = (look.elevation * 180) / Math.PI;
    if (el < 10) {
      if (best) break; // pass finished
      continue;
    }
    if (altAz(Body.Sun, t, obs).alt > -6) continue; // sky too bright to see it
    // is the station in sunlight? (cylindrical Earth-shadow test)
    const sv = GeoVector(Body.Sun, t, true);
    const sl = Math.hypot(sv.x, sv.y, sv.z);
    const u = { x: sv.x / sl, y: sv.y / sl, z: sv.z / sl };
    const r = pv.position;
    const along = r.x * u.x + r.y * u.y + r.z * u.z;
    const perp = Math.hypot(r.x - along * u.x, r.y - along * u.y, r.z - along * u.z);
    if (along < 0 && perp < EARTH_R) continue;
    const az = (look.azimuth * 180) / Math.PI;
    if (!best) best = { start: t, maxEl: el, az };
    else if (el > best.maxEl) best.maxEl = el;
  }
  if (!best) return { icon: 'satellite', label: 'ISS', value: 'no visible pass this week' };
  return {
    icon: 'satellite',
    label: 'ISS pass',
    value: `${dayTime(best.start, now)} from the ${compass(best.az)}`,
    hint: `${inTime(best.start, now)} · peaks ${Math.round(best.maxEl)}°`,
    at: best.start,
  };
}
