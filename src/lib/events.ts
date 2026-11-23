/**
 * The sky calendar, calculated rather than typed in. Works at build time and in the browser.
 *
 * - Equinoxes & solstices, new & full Moons (with traditional names and supermoons), lunar and solar
 *   eclipses, oppositions of the outer planets and greatest elongations of Mercury & Venus all come
 *   from astronomy-engine's search functions.
 * - Meteor-shower peaks are the moments the Sun reaches each shower's peak solar longitude
 *   (International Meteor Organization), so they're right for every year without editing.
 * - With a location, each event says whether and how well it can be seen from there.
 * - Your own events (src/data/sky-events.json) are merged in.
 */
import * as A from 'astronomy-engine';
import custom from '../data/sky-events.json';

export type EventKind = 'meteor' | 'moon' | 'eclipse' | 'planet' | 'season' | 'iss' | 'custom';
export type Tone = 'good' | 'fair' | 'poor' | 'none';
export interface SkyEvent {
  id: string;
  kind: EventKind;
  title: string;
  /** the moment of the event (peak, exact phase…) */
  time: Date;
  /** true when the time of day is meaningful; false for "this date" events */
  timed: boolean;
  detail: string;
  /** visibility from the visitor's location, when one is known */
  note?: { tone: Tone; text: string };
}
export type Place = { lat: number; lon: number };

const DAY = 86_400_000;
const KM_PER_AU = 149_597_870.7;
const hhmm = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const compass = (az: number) => COMPASS[Math.round((((az % 360) + 360) % 360) / 45) % 8];
const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, '');

function altOf(body: A.Body, t: Date, obs: A.Observer) {
  const eq = A.Equator(body, t, obs, true, true);
  const h = A.Horizon(t, obs, eq.ra, eq.dec, 'normal');
  return { alt: h.altitude, az: h.azimuth };
}
const radiantAlt = (raDeg: number, decDeg: number, t: Date, obs: A.Observer) => A.Horizon(t, obs, raDeg / 15, decDeg, 'normal').altitude;

/** Expected hourly rate at one moment: ZHR × fall-off from the peak × radiant height × moonlight. */
function meteorRate(s: { zhr: number; fall: number }, daysFromPeak: number, radiantAltDeg: number, moonAlt: number, moonLit: number) {
  if (radiantAltDeg <= 0) return 0;
  return s.zhr * Math.pow(10, -s.fall * Math.abs(daysFromPeak)) * Math.sin((radiantAltDeg * Math.PI) / 180) * (moonAlt > 0 ? 1 - 0.6 * moonLit : 1);
}

/* ---------------- meteor showers (IMO working list: peak λ☉ J2000, radiant, ZHR) ---------------- */
const SHOWERS = [
  { code: 'QUA', before: 6, after: 9, fall: 1.8, name: 'Quadrantids', lambda: 283.15, ra: 230, dec: 49, zhr: 80, blurb: 'A short, sharp peak lasting only a few hours.' },
  { code: 'LYR', before: 8, after: 8, fall: 0.4, name: 'Lyrids', lambda: 32.32, ra: 271, dec: 34, zhr: 18, blurb: 'Debris from Comet Thatcher; occasional bright fireballs.' },
  { code: 'ETA', before: 17, after: 22, fall: 0.08, name: 'Eta Aquariids', lambda: 45.5, ra: 338, dec: -1, zhr: 50, blurb: "Dust from Halley's Comet; best from the tropics and south, before dawn." },
  { code: 'SDA', before: 18, after: 24, fall: 0.1, name: 'Southern Delta Aquariids', lambda: 127, ra: 340, dec: -16, zhr: 25, blurb: 'A steady, faint shower, best from southern and tropical latitudes.' },
  { code: 'PER', before: 26, after: 12, fall: 0.25, name: 'Perseids', lambda: 140.0, ra: 48, dec: 58, zhr: 100, blurb: 'The famous summer shower, rich in bright meteors.' },
  { code: 'DRA', before: 2, after: 2, fall: 1, name: 'Draconids', lambda: 195.4, ra: 262, dec: 54, zhr: 10, blurb: 'Usually quiet, but capable of surprise outbursts; best in the evening.' },
  { code: 'ORI', before: 19, after: 17, fall: 0.12, name: 'Orionids', lambda: 208, ra: 95, dec: 16, zhr: 20, blurb: "Halley's Comet again: fast meteors after midnight." },
  { code: 'LEO', before: 11, after: 13, fall: 0.35, name: 'Leonids', lambda: 235.27, ra: 152, dec: 22, zhr: 15, blurb: 'Fast meteors from Comet Tempel–Tuttle; famous for historic storms.' },
  { code: 'GEM', before: 10, after: 6, fall: 0.5, name: 'Geminids', lambda: 262.2, ra: 112, dec: 33, zhr: 150, blurb: 'The richest shower of the year, active from late evening.' },
  { code: 'URS', before: 5, after: 4, fall: 0.6, name: 'Ursids', lambda: 270.7, ra: 217, dec: 76, zhr: 10, blurb: 'A modest shower around the December solstice, for northern observers.' },
];

function meteorEvents(from: Date, to: Date, place?: Place): SkyEvent[] {
  const out: SkyEvent[] = [];
  const T = (from.getUTCFullYear() - 2000) / 100;
  for (const s of SHOWERS) {
    // IMO longitudes are J2000; astronomy-engine searches the true longitude of date, so add precession
    const target = (s.lambda + 1.3969713 * T) % 360;
    // start well before `from`: astronomy-engine's SearchSunLongitude skips to the following year when
    // the target is less than ~2.5 days after the start date. Peaks found too early are skipped below.
    let start = new Date(from.valueOf() - 20 * DAY);
    while (start < to) {
      const t = A.SearchSunLongitude(target, start, 370);
      if (!t || t.date > to) break;
      if (t.date >= new Date(from.valueOf() - DAY)) {
        const ev: SkyEvent = {
          id: `meteor-${s.code}-${t.date.getUTCFullYear()}`,
          kind: 'meteor',
          title: `${s.name} meteor shower peak`,
          time: t.date,
          timed: false,
          detail: `${s.blurb} Up to ~${s.zhr} meteors an hour in a perfectly dark sky with the radiant overhead.`,
        };
        if (place) ev.note = meteorNote(s, t.date, place);
        out.push(ev);
      }
      start = new Date(t.date.valueOf() + 300 * DAY);
    }
  }
  return out;
}

/** The darkest, best-placed hour around the peak: radiant height, Moon, and a realistic rate. */
function meteorNote(s: (typeof SHOWERS)[number], peak: Date, place: Place): SkyEvent['note'] {
  const obs = new A.Observer(place.lat, place.lon, 0);
  let best: { t: Date; score: number; rad: number; moonAlt: number } | null = null;
  for (let m = -14 * 60; m <= 14 * 60; m += 20) {
    const t = new Date(peak.valueOf() + m * 60_000);
    if (altOf(A.Body.Sun, t, obs).alt > -12) continue;
    const rad = radiantAlt(s.ra, s.dec, t, obs);
    if (rad <= 0) continue;
    const moonAlt = altOf(A.Body.Moon, t, obs).alt;
    const lit = A.Illumination(A.Body.Moon, t).phase_fraction;
    const score = meteorRate(s, m / 1440, rad, moonAlt, lit);
    if (!best || score > best.score) best = { t, score, rad, moonAlt };
  }
  if (!best) return { tone: 'none', text: 'The radiant stays below the horizon during darkness here: not visible from your location.' };
  const lit = Math.round(A.Illumination(A.Body.Moon, best.t).phase_fraction * 100);
  const rate = Math.round(best.score);
  const moon = best.moonAlt > 0 ? `the ${lit}% Moon is up` : lit > 5 ? `the Moon (${lit}%) is down` : 'no Moon';
  const tone: Tone = rate >= 30 ? 'good' : rate >= 10 ? 'fair' : 'poor';
  return { tone, text: `Best around ${hhmm(best.t)}: radiant ${Math.round(best.rad)}° up, ${moon}. Expect up to ~${rate}/hour from a dark site, fewer from town.` };
}

/**
 * Meteor showers active tonight (within each shower's activity period), for the sky bar's timeline:
 * the best time to watch during darkness, how high the radiant gets and a realistic hourly rate,
 * allowing for distance from the peak (rates fall off roughly as 10^(−fall × days)) and moonlight.
 * `before`/`after` (days) and `fall` are approximations of the IMO activity profiles.
 */
export function showersTonight(place: Place, night: { start: Date; end: Date }) {
  const obs = new A.Observer(place.lat, place.lon, 0);
  const mid = new Date((night.start.valueOf() + night.end.valueOf()) / 2);
  const T = (mid.getUTCFullYear() - 2000) / 100;
  const out: { code: string; name: string; peak: Date; daysToPeak: number; best: Date; radiantAlt: number; rate: number; moonUp: boolean; moonLit: number }[] = [];
  for (const s of SHOWERS) {
    const target = (s.lambda + 1.3969713 * T) % 360;
    const t = A.SearchSunLongitude(target, new Date(mid.valueOf() - 40 * DAY), 80);
    if (!t) continue;
    const peak = t.date;
    const days = (mid.valueOf() - peak.valueOf()) / DAY; // + after the peak
    if (days < -s.before || days > s.after) continue;
    let best: { t: Date; score: number; rad: number; moonAlt: number; lit: number } | null = null;
    for (let ms = night.start.valueOf(); ms <= night.end.valueOf(); ms += 15 * 60_000) {
      const d = new Date(ms);
      if (altOf(A.Body.Sun, d, obs).alt > -12) continue;
      const rad = radiantAlt(s.ra, s.dec, d, obs);
      if (rad <= 5) continue;
      const moonAlt = altOf(A.Body.Moon, d, obs).alt;
      const lit = A.Illumination(A.Body.Moon, d).phase_fraction;
      const score = meteorRate(s, (d.valueOf() - peak.valueOf()) / DAY, rad, moonAlt, lit);
      if (!best || score > best.score) best = { t: d, score, rad, moonAlt, lit };
    }
    if (!best) continue; // radiant never up in darkness here
    const rate = Math.round(best.score); // score is already the expected hourly rate
    out.push({ code: s.code, name: s.name, peak, daysToPeak: -days, best: best.t, radiantAlt: best.rad, rate, moonUp: best.moonAlt > 0, moonLit: best.lit });
  }
  return out;
}

/* ---------------- Moon: new & full ---------------- */
const FULL_NAMES = ['Wolf', 'Snow', 'Worm', 'Pink', 'Flower', 'Strawberry', 'Buck', 'Sturgeon', 'Corn', "Hunter's", 'Beaver', 'Cold'];

function moonEvents(from: Date, to: Date): SkyEvent[] {
  const out: SkyEvent[] = [];
  let q = A.SearchMoonQuarter(from);
  while (q.time.date < to) {
    const t = q.time.date;
    if (q.quarter === 0) {
      out.push({ id: `moon-new-${ymd(t)}`, kind: 'moon', title: 'New Moon', time: t, timed: true, detail: 'The darkest nights of the month: the best few days for galaxies, nebulae and the Milky Way.' });
    } else if (q.quarter === 2) {
      const km = A.GeoMoon(q.time).Length() * KM_PER_AU;
      const supermoon = km < 360_000;
      const name = FULL_NAMES[t.getUTCMonth()];
      out.push({
        id: `moon-full-${ymd(t)}`,
        kind: 'moon',
        title: supermoon ? `Full Moon (${name} Moon), a supermoon` : `Full Moon (${name} Moon)`,
        time: t,
        timed: true,
        detail: `${Math.round(km).toLocaleString()} km away${supermoon ? ': about 7% larger and 15% brighter than an average full Moon' : ''}. Bright skies: a night for the Moon itself, planets or narrowband imaging.`,
      });
    }
    q = A.NextMoonQuarter(q);
  }
  return out;
}

/* ---------------- eclipses ---------------- */
function eclipseEvents(from: Date, to: Date, place?: Place): SkyEvent[] {
  const out: SkyEvent[] = [];
  const obs = place ? new A.Observer(place.lat, place.lon, 0) : null;

  let le = A.SearchLunarEclipse(from);
  while (le.peak.date < to) {
    const t = le.peak.date;
    const kind = le.kind === 'total' ? 'Total' : le.kind === 'partial' ? 'Partial' : 'Penumbral';
    const ev: SkyEvent = {
      id: `eclipse-lunar-${ymd(t)}`,
      kind: 'eclipse',
      title: `${kind} lunar eclipse`,
      time: t,
      timed: true,
      detail:
        le.kind === 'total'
          ? `The Moon turns copper-red in Earth's shadow for about ${Math.round(le.sd_total * 2)} minutes. Safe to watch with the naked eye.`
          : le.kind === 'partial'
            ? `Part of the Moon passes through Earth's dark shadow for about ${Math.round(le.sd_partial * 2)} minutes. Safe to watch with the naked eye.`
            : "The Moon only grazes Earth's outer shadow: a subtle dusky shading, easy to miss.",
    };
    if (obs) {
      const a = altOf(A.Body.Moon, t, obs).alt;
      if (a > 0) ev.note = { tone: le.kind === 'penumbral' ? 'fair' : 'good', text: `Visible from your location: the Moon is ${Math.round(a)}° up at mid-eclipse (${hhmm(t)}).` };
      else {
        const half = (le.kind === 'penumbral' ? le.sd_penum : le.sd_partial) * 60_000;
        const ends = altOf(A.Body.Moon, new Date(t.valueOf() - half), obs).alt > 0 || altOf(A.Body.Moon, new Date(t.valueOf() + half), obs).alt > 0;
        ev.note = ends ? { tone: 'fair', text: 'Partly visible: the Moon is up for only part of the eclipse from here.' } : { tone: 'none', text: 'Not visible from your location: the Moon is below the horizon.' };
      }
    }
    out.push(ev);
    le = A.NextLunarEclipse(le.peak);
  }

  let se = A.SearchGlobalSolarEclipse(from);
  while (se.peak.date < to) {
    const t = se.peak.date;
    const kind = se.kind === 'total' ? 'Total' : se.kind === 'annular' ? 'Annular' : 'Partial';
    const ev: SkyEvent = {
      id: `eclipse-solar-${ymd(t)}`,
      kind: 'eclipse',
      title: `${kind} solar eclipse`,
      time: t,
      timed: true,
      detail: `${se.kind === 'partial' ? 'The Moon covers part of the Sun' : se.kind === 'annular' ? 'A "ring of fire" along a narrow path' : 'Totality along a narrow path'}. Never look at the Sun without certified eclipse glasses or a solar filter.`,
    };
    if (obs) {
      try {
        const local = A.SearchLocalSolarEclipse(new Date(t.valueOf() - 2 * DAY), obs);
        const near = Math.abs(local.peak.time.date.valueOf() - t.valueOf()) < 2 * DAY;
        if (near && local.peak.altitude > 0) {
          const pct = Math.round(local.obscuration * 100);
          ev.note = {
            tone: local.kind === 'partial' && pct < 20 ? 'fair' : 'good',
            text: `Visible from your location as a ${local.kind} eclipse: ${pct}% of the Sun covered at ${hhmm(local.peak.time.date)}.`,
          };
        } else ev.note = { tone: 'none', text: 'Not visible from your location.' };
      } catch {
        ev.note = { tone: 'none', text: 'Not visible from your location.' };
      }
    }
    out.push(ev);
    se = A.NextGlobalSolarEclipse(se.peak);
  }
  return out;
}

/* ---------------- planets ---------------- */
function planetEvents(from: Date, to: Date, place?: Place): SkyEvent[] {
  const out: SkyEvent[] = [];
  const obs = place ? new A.Observer(place.lat, place.lon, 0) : null;
  for (const [body, name] of [[A.Body.Mars, 'Mars'], [A.Body.Jupiter, 'Jupiter'], [A.Body.Saturn, 'Saturn']] as const) {
    const t = A.SearchRelativeLongitude(body, 0, from);
    if (t.date >= to) continue;
    const mag = A.Illumination(body, t).mag;
    const dist = A.GeoVector(body, t, true).Length();
    out.push({
      id: `planet-opp-${name}-${ymd(t.date)}`,
      kind: 'planet',
      title: `${name} at opposition`,
      time: t.date,
      timed: false,
      detail: `${name} is opposite the Sun: up all night, at its biggest and brightest (magnitude ${mag.toFixed(1)}, ${(dist * KM_PER_AU / 1e6).toFixed(0)} million km away). The best weeks of the year to observe it.`,
    });
  }
  for (const [body, name] of [[A.Body.Mercury, 'Mercury'], [A.Body.Venus, 'Venus']] as const) {
    let start = from;
    for (let k = 0; k < 8; k++) {
      const e = A.SearchMaxElongation(body, start);
      if (e.time.date >= to) break;
      const evening = e.visibility === 'evening';
      const ev: SkyEvent = {
        id: `planet-elong-${name}-${ymd(e.time.date)}`,
        kind: 'planet',
        title: `${name} at greatest ${evening ? 'evening' : 'morning'} elongation`,
        time: e.time.date,
        timed: false,
        detail: `${name} is ${e.elongation.toFixed(0)}° from the Sun, its widest separation: look low in the ${evening ? 'west after sunset' : 'east before sunrise'}.`,
      };
      if (obs) {
        // how high is it at civil twilight that day?
        const tw = A.SearchAltitude(A.Body.Sun, obs, evening ? -1 : +1, new Date(e.time.date.valueOf() - (evening ? 0.2 : 0.7) * DAY), 1.5, -6);
        if (tw) {
          const p = altOf(body, tw.date, obs);
          ev.note =
            p.alt > 12
              ? { tone: 'good', text: `From your location: ${Math.round(p.alt)}° up in the ${compass(p.az)} at ${hhmm(tw.date)}.` }
              : p.alt > 4
                ? { tone: 'fair', text: `From your location: only ${Math.round(p.alt)}° up in the ${compass(p.az)} at ${hhmm(tw.date)}; needs a clear, flat horizon.` }
                : { tone: 'poor', text: 'From your location it stays very low in the twilight: hard to see.' };
        }
      }
      out.push(ev);
      start = new Date(e.time.date.valueOf() + 20 * DAY);
    }
  }
  return out;
}

/* ---------------- the Moon passing planets ---------------- */
const sepDeg = (a: A.Vector, b: A.Vector) => A.AngleBetween(a, b);

/**
 * Close approaches of the Moon to the bright planets (geocentric separation under 4°), found by
 * sampling every 4 hours and refining each minimum. With a location, says when and where to look
 * and how far apart they appear from there (parallax shifts the Moon by up to a degree).
 */
function conjunctionEvents(from: Date, to: Date, place?: Place): SkyEvent[] {
  const out: SkyEvent[] = [];
  const obs = place ? new A.Observer(place.lat, place.lon, 0) : null;
  const STEP = 6 * 3600e3;
  const planets = [[A.Body.Venus, 'Venus'], [A.Body.Jupiter, 'Jupiter'], [A.Body.Mars, 'Mars'], [A.Body.Saturn, 'Saturn'], [A.Body.Mercury, 'Mercury']] as const;
  // the Moon's position is shared by all five planets: compute each sample once
  const times: number[] = [];
  for (let t = from.valueOf() - STEP; t < to.valueOf(); t += STEP) times.push(t);
  const moonAt = times.map((t) => A.GeoMoon(new Date(t)));
  for (const [body, name] of planets) {
    const sep = (t: number) => sepDeg(A.GeoMoon(new Date(t)), A.GeoVector(body, new Date(t), true));
    const s = times.map((t, i) => sepDeg(moonAt[i], A.GeoVector(body, new Date(t), true)));
    let prev2 = s[0], prev = s[1];
    for (let i = 2; i < times.length; i++) {
      const t = times[i];
      const cur = s[i];
      if (prev < prev2 && prev <= cur && prev < 6) {
        // golden-section refine around t - STEP
        let a = t - 2 * STEP, b = t;
        for (let k = 0; k < 18; k++) {
          const m1 = b - (b - a) / 1.618, m2 = a + (b - a) / 1.618;
          if (sep(m1) < sep(m2)) b = m2; else a = m1;
        }
        const tm = new Date((a + b) / 2);
        const s = sep(tm.valueOf());
        // skip when the pair is lost in the Sun's glare
        const elong = A.AngleFromSun(body, tm);
        if (s < 4 && elong > (name === 'Mercury' ? 12 : 15)) {
          const ev: SkyEvent = {
            id: `conj-${name}-${ymd(tm)}`,
            kind: 'moon',
            title: s < 0.6 ? `The Moon passes very close to ${name}` : `The Moon meets ${name}`,
            time: tm,
            timed: false,
            detail: `The Moon and ${name} appear about ${s.toFixed(1)}° apart${s < 0.6 ? '. From some places on Earth the Moon covers the planet (an occultation)' : ''}. ${s < 2 ? 'Both fit in one binocular view.' : 'A lovely pairing for the naked eye or a wide photo.'}`,
          };
          if (obs) ev.note = conjunctionNote(body, name, tm, obs);
          out.push(ev);
        }
      }
      prev2 = prev;
      prev = cur;
    }
  }
  return out;
}

/** Best dark moment within ±14 h when both are well up, with the separation seen from here. */
function conjunctionNote(body: A.Body, name: string, t: Date, obs: A.Observer): SkyEvent['note'] {
  let best: { t: Date; alt: number; az: number; sep: number } | null = null;
  for (let m = -14 * 60; m <= 14 * 60; m += 20) {
    const tt = new Date(t.valueOf() + m * 60_000);
    if (altOf(A.Body.Sun, tt, obs).alt > -6) continue;
    const moon = altOf(A.Body.Moon, tt, obs);
    if (moon.alt < 8) continue;
    const em = A.Equator(A.Body.Moon, tt, obs, true, true), ep = A.Equator(body, tt, obs, true, true);
    const sep = sepDeg(em.vec, ep.vec);
    // prefer the closest moment, but reward height above the horizon
    const score = -sep + moon.alt / 40;
    if (!best || score > -best.sep + best.alt / 40) best = { t: tt, alt: moon.alt, az: moon.az, sep };
  }
  if (!best) return { tone: 'none', text: `Not well placed from your location: the Moon and ${name} are in daylight or below the horizon.` };
  const tone: Tone = best.sep < 3 && best.alt > 15 ? 'good' : best.alt > 15 ? 'fair' : 'poor';
  return { tone, text: `Look ${compass(best.az)}, ${Math.round(best.alt)}° up, around ${hhmm(best.t)} on ${best.t.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}: ${best.sep.toFixed(1)}° apart from your location.` };
}

/* ---------------- seasons ---------------- */
function seasonEvents(from: Date, to: Date, place?: Place): SkyEvent[] {
  const out: SkyEvent[] = [];
  const south = place ? place.lat < 0 : false;
  const tropics = place ? Math.abs(place.lat) < 23.4 : false;
  for (let y = from.getUTCFullYear(); y <= to.getUTCFullYear(); y++) {
    const s = A.Seasons(y);
    const list: [A.AstroTime, string, string][] = [
      [s.mar_equinox, 'March equinox', 'Day and night are nearly equal everywhere.'],
      [s.jun_solstice, 'June solstice', place ? (south ? 'The longest night of the year where you are: the most imaging time.' : tropics ? 'The Sun reaches its northernmost point.' : 'The shortest night of the year where you are.') : 'Longest night in the Southern Hemisphere, shortest in the Northern.'],
      [s.sep_equinox, 'September equinox', 'Day and night are nearly equal everywhere.'],
      [s.dec_solstice, 'December solstice', place ? (south ? 'The shortest night of the year where you are.' : tropics ? 'The Sun reaches its southernmost point.' : 'The longest night of the year where you are: the most imaging time.') : 'Longest night in the Northern Hemisphere, shortest in the Southern.'],
    ];
    for (const [t, title, detail] of list) if (t.date >= from && t.date < to) out.push({ id: `season-${ymd(t.date)}`, kind: 'season', title, time: t.date, timed: true, detail });
  }
  return out;
}

/* ---------------- your own events ---------------- */
function customEvents(from: Date, to: Date): SkyEvent[] {
  return (custom.events as { date: string; title: string; description: string; time?: string }[])
    .map((e) => ({
      id: `custom-${e.date}-${e.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      kind: 'custom' as const,
      title: e.title,
      time: new Date(e.time ? `${e.date}T${e.time}` : `${e.date}T12:00`),
      timed: !!e.time,
      detail: e.description,
    }))
    .filter((e) => e.time >= new Date(from.valueOf() - DAY) && e.time < to);
}

/** Everything coming up between `from` and `from + days`, soonest first. */
export function skyEvents(from: Date, days: number, place?: Place): SkyEvent[] {
  const to = new Date(from.valueOf() + days * DAY);
  const all = [
    ...meteorEvents(from, to, place),
    ...moonEvents(from, to),
    ...eclipseEvents(from, to, place),
    ...planetEvents(from, to, place),
    ...conjunctionEvents(from, to, place),
    ...seasonEvents(from, to, place),
    ...customEvents(from, to),
  ];
  return all.sort((a, b) => a.time.valueOf() - b.time.valueOf());
}
