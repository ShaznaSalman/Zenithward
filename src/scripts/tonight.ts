/**
 * "Should I go out tonight?" — combines three things an observer actually checks:
 *   1. Darkness: when astronomical twilight ends and begins (astronomy-engine)
 *   2. The Moon: how bright it is and when it's up
 *   3. Clouds: hourly cloud cover from Open-Meteo (free, no key; cached for an hour,
 *      and an older copy is used when offline in the field)
 * Everything is sampled every 15 minutes from sunset to sunrise.
 */
import { Body, Observer, SearchRiseSet, Equator, Horizon, Illumination } from 'astronomy-engine';

const STEP = 15 * 60_000;
const CLEAR = 40; // % cloud cover below which a sample counts as "clear enough"
const DIM_MOON = 0.15; // a Moon this thin barely brightens the sky

export type Sample = { t: Date; sun: number; moon: number; cloud: number | null };
export type Window = { start: Date; end: Date; hours: number; cloud: number | null };
export type Verdict = 'go' | 'maybe' | 'stay' | 'sun';
export type Tonight = {
  verdict: Verdict;
  headline: string;
  detail: string;
  sunset: Date;
  sunrise: Date;
  samples: Sample[];
  best: Window | null;
  moonIllum: number;
  moonRise: Date | null;
  moonSet: Date | null;
  darkHours: number;
  avgCloud: number | null;
  forecast: { ok: boolean; stale: boolean; fetched: Date | null };
};

const alt = (body: Body, t: Date, obs: Observer) => {
  const eq = Equator(body, t, obs, true, true);
  return Horizon(t, obs, eq.ra, eq.dec, 'normal').altitude;
};
export const hhmm = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const hrs = (h: number) => {
  const m = Math.round(h * 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`;
};

/* ---------- Night & Moon geometry ---------- */

/** Sunset → sunrise for the night that contains `from`, or the next one if it's daytime. */
function nightBounds(obs: Observer, from: Date): { sunset: Date; sunrise: Date } | null {
  let sunset: Date;
  if (alt(Body.Sun, from, obs) > -0.8) {
    const s = SearchRiseSet(Body.Sun, obs, -1, from, 1.2);
    if (!s) return null; // midnight sun
    sunset = s.date;
  } else {
    // already night: find when it started, so the timeline shows the whole night
    const prev = SearchRiseSet(Body.Sun, obs, -1, new Date(from.valueOf() - 86_400_000), 1.2);
    sunset = prev && prev.date < from ? prev.date : from;
  }
  const r = SearchRiseSet(Body.Sun, obs, +1, sunset, 1.2);
  const sunrise = r ? r.date : new Date(sunset.valueOf() + 16 * 3600e3); // polar night
  return { sunset, sunrise };
}

function moonEvents(obs: Observer, a: Date, b: Date) {
  const days = (b.valueOf() - a.valueOf()) / 86_400_000;
  const rise = SearchRiseSet(Body.Moon, obs, +1, a, days);
  const set = SearchRiseSet(Body.Moon, obs, -1, a, days);
  return { rise: rise?.date ?? null, set: set?.date ?? null };
}

/* ---------- Clouds (Open-Meteo) ---------- */

type Forecast = { t: number; hours: Record<number, number> };

async function getClouds(lat: number, lon: number): Promise<{ data: Forecast | null; stale: boolean }> {
  const key = `wx:${lat.toFixed(2)},${lon.toFixed(2)}`;
  let cached: Forecast | null = null;
  try { cached = JSON.parse(localStorage.getItem(key) ?? 'null'); } catch {}
  if (cached && Date.now() - cached.t < 3600e3) return { data: cached, stale: false };
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&hourly=cloud_cover&forecast_days=3&timezone=GMT`;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    const json = await (await fetch(url, { signal: ctl.signal })).json();
    clearTimeout(timer);
    const hours: Record<number, number> = {};
    (json.hourly.time as string[]).forEach((s, i) => {
      const v = json.hourly.cloud_cover[i];
      if (typeof v === 'number') hours[Date.parse(s + ':00Z')] = v;
    });
    const data = { t: Date.now(), hours };
    try { localStorage.setItem(key, JSON.stringify(data)); } catch {}
    return { data, stale: false };
  } catch {
    // offline in a field? an older forecast beats none, for up to a day and a half
    if (cached && Date.now() - cached.t < 36 * 3600e3) return { data: cached, stale: true };
    return { data: null, stale: false };
  }
}

const cloudAt = (f: Forecast | null, t: Date) => {
  if (!f) return null;
  const h = Math.floor(t.valueOf() / 3600e3) * 3600e3;
  const a = f.hours[h], b = f.hours[h + 3600e3];
  if (a == null) return b ?? null;
  if (b == null) return a;
  const k = (t.valueOf() - h) / 3600e3;
  return a + (b - a) * k;
};

/* ---------- Putting it together ---------- */

const isDark = (s: Sample, darkSun: number) => s.sun < darkSun;
const moonOk = (s: Sample, illum: number) => s.moon < 0 || illum < DIM_MOON;
const clearOk = (s: Sample) => s.cloud == null || s.cloud < CLEAR;

function longestRun(samples: Sample[], ok: (s: Sample) => boolean): Window | null {
  let best: Window | null = null;
  let i = 0;
  while (i < samples.length) {
    if (!ok(samples[i])) { i++; continue; }
    let j = i;
    while (j + 1 < samples.length && ok(samples[j + 1])) j++;
    const hours = ((j - i + 1) * STEP) / 3600e3;
    if (!best || hours > best.hours) {
      const run = samples.slice(i, j + 1).filter((s) => s.cloud != null);
      best = {
        start: samples[i].t,
        end: new Date(samples[j].t.valueOf() + STEP),
        hours,
        cloud: run.length ? run.reduce((a, s) => a + s.cloud!, 0) / run.length : null,
      };
    }
    i = j + 1;
  }
  return best;
}

/** Moon brightness and timing for one night, used by the event cards. No weather. */
export function moonForNight(lat: number, lon: number, date: Date) {
  const obs = new Observer(lat, lon, 0);
  const noon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const night = nightBounds(obs, noon);
  if (!night) return null;
  const mid = new Date((night.sunset.valueOf() + night.sunrise.valueOf()) / 2);
  const illum = Illumination(Body.Moon, mid).phase_fraction;
  const samples: Sample[] = [];
  for (let t = night.sunset.valueOf(); t < night.sunrise.valueOf(); t += STEP) {
    const d = new Date(t);
    samples.push({ t: d, sun: alt(Body.Sun, d, obs), moon: alt(Body.Moon, d, obs), cloud: null });
  }
  const darkSun = samples.some((s) => s.sun < -18) ? -18 : -12;
  const dark = samples.filter((s) => isDark(s, darkSun));
  const moonFree = dark.filter((s) => moonOk(s, illum));
  const { rise, set } = moonEvents(obs, night.sunset, night.sunrise);
  return {
    illum,
    rise,
    set,
    darkHours: (dark.length * STEP) / 3600e3,
    moonFreeHours: (moonFree.length * STEP) / 3600e3,
  };
}

/** One-line Moon note for a meteor shower or other night-sky event. */
export function eventMoonNote(lat: number, lon: number, date: Date) {
  const m = moonForNight(lat, lon, date);
  if (!m) return null;
  const pct = Math.round(m.illum * 100);
  const share = m.darkHours ? m.moonFreeHours / m.darkHours : 0;
  if (m.illum < DIM_MOON) return { tone: 'good', text: `Moon ${pct}% lit: dark skies all night.` };
  if (share >= 0.95) return { tone: 'good', text: `Moon ${pct}% lit, but below the horizon during the dark hours.` };
  if (share >= 0.3) {
    const when = m.set && (!m.rise || m.set < m.rise) ? `sets ${hhmm(m.set)}, dark after that` : m.rise ? `rises ${hhmm(m.rise)}, dark until then` : '';
    return { tone: 'fair', text: `Moon ${pct}% lit${when ? `, ${when}` : ''} (${hrs(m.moonFreeHours)} moonless).` };
  }
  return { tone: 'poor', text: `Bright Moon (${pct}%) up most of the night: only the brightest meteors will show.` };
}

export async function tonight(lat: number, lon: number, now = new Date()): Promise<Tonight | { verdict: 'sun'; headline: string; detail: string }> {
  const obs = new Observer(lat, lon, 0);
  const night = nightBounds(obs, now);
  if (!night) return { verdict: 'sun', headline: 'The Sun doesn’t set tonight', detail: 'Midnight-sun season at your latitude: try the Moon, planets and the Sun itself (with a proper solar filter).' };

  const { data, stale } = await getClouds(lat, lon);
  const samples: Sample[] = [];
  for (let t = night.sunset.valueOf(); t < night.sunrise.valueOf(); t += STEP) {
    const d = new Date(t);
    samples.push({ t: d, sun: alt(Body.Sun, d, obs), moon: alt(Body.Moon, d, obs), cloud: cloudAt(data, d) });
  }
  // the rest of tonight only: what's already passed doesn't count towards the verdict
  const ahead = samples.filter((s) => s.t.valueOf() + STEP > now.valueOf());

  const mid = new Date((night.sunset.valueOf() + night.sunrise.valueOf()) / 2);
  const illum = Illumination(Body.Moon, mid).phase_fraction;
  const pct = Math.round(illum * 100);
  const { rise, set } = moonEvents(obs, night.sunset, night.sunrise);

  // summer at high latitudes: never astronomically dark, so settle for nautical darkness
  const astro = ahead.some((s) => s.sun < -18);
  const darkSun = astro ? -18 : -12;
  const dark = ahead.filter((s) => isDark(s, darkSun));
  const darkHours = (dark.length * STEP) / 3600e3;
  const withCloud = dark.filter((s) => s.cloud != null);
  const avgCloud = withCloud.length ? withCloud.reduce((a, s) => a + s.cloud!, 0) / withCloud.length : null;
  const clearDark = dark.filter(clearOk);
  const clearDarkHours = (clearDark.length * STEP) / 3600e3;

  const best = longestRun(ahead, (s) => isDark(s, darkSun) && moonOk(s, illum) && clearOk(s));
  // samples are 15 minutes apart: snap the window's edges to the exact moonrise / moonset
  if (best && illum >= DIM_MOON) {
    if (rise && rise > best.start && rise < best.end) best.end = rise;
    if (set && set < best.start && best.start.valueOf() - set.valueOf() < STEP) best.start = set;
    best.hours = (best.end.valueOf() - best.start.valueOf()) / 3600e3;
  }
  const bestClear = longestRun(ahead, (s) => isDark(s, darkSun) && clearOk(s));
  const moonUpDark = dark.filter((s) => !moonOk(s, illum)).length / Math.max(dark.length, 1);

  let verdict: Verdict;
  let headline: string;
  let detail: string;
  const moonPhrase = illum < DIM_MOON ? `a thin ${pct}% Moon` : `a ${pct}% Moon`;

  if (!dark.length) {
    verdict = 'maybe';
    headline = 'Too bright for deep sky tonight';
    detail = 'The sky never gets properly dark from here tonight. The Moon, planets and bright stars still work.';
  } else if (avgCloud != null && avgCloud >= 75) {
    verdict = 'stay';
    headline = 'Clouded out: stay in';
    detail = `About ${Math.round(avgCloud)}% cloud through the dark hours. A good night to process old data or plan the next clear one.`;
  } else if (best && best.hours >= 2) {
    verdict = 'go';
    headline = `Go out: clear and ${illum < DIM_MOON ? 'dark' : 'moonless'} ${hhmm(best.start)}–${hhmm(best.end)}`;
    // say what closes the window, so "go out" and a high cloud average never read as a contradiction
    const after = ahead.find((s) => s.t >= best.end);
    const why = !after || !isDark(after, darkSun)
      ? ' until dawn twilight'
      : !clearOk(after)
        ? `, then cloud rolls in, so set up early`
        : !moonOk(after, illum)
          ? ` before the ${pct}% Moon rises`
          : '';
    detail = `${hrs(best.hours)} of proper darkness${why}. Galaxies and faint nebulae are on.`;
  } else if (clearDarkHours >= 1.5 && moonUpDark > 0.5 && bestClear) {
    verdict = 'maybe';
    headline = `Clear, but the ${pct}% Moon is up`;
    detail = `${hrs(clearDarkHours)} of clear dark sky, mostly under moonlight. Great for the Moon, planets, double stars and clusters; deep-sky imaging wants a narrowband filter.`;
  } else if (best && best.hours >= 0.5) {
    verdict = 'maybe';
    headline = `A short window: ${hhmm(best.start)}–${hhmm(best.end)}`;
    detail = `${hrs(best.hours)} of dark, ${illum < DIM_MOON ? 'moonless' : 'moon-free'} sky between the clouds. Have the gear ready before it opens.`;
  } else if (avgCloud == null) {
    verdict = illum < 0.45 ? 'go' : 'maybe';
    headline = illum < 0.45 ? 'Dark skies, if it’s clear' : `Bright ${pct}% Moon tonight`;
    detail = `Couldn’t load the cloud forecast, so look outside. ${hrs(darkHours)} of darkness, with ${moonPhrase}.`;
  } else {
    verdict = 'stay';
    headline = 'Patchy cloud: probably not worth it';
    detail = `Only ${hrs(clearDarkHours)} of clear dark sky, in scattered gaps. Keep an eye on it if you’re keen.`;
  }

  return {
    verdict,
    headline,
    detail,
    sunset: night.sunset,
    sunrise: night.sunrise,
    samples,
    best,
    moonIllum: illum,
    moonRise: rise,
    moonSet: set,
    darkHours,
    avgCloud,
    forecast: { ok: !!data, stale, fetched: data ? new Date(data.t) : null },
  };
}
