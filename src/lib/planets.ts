/**
 * Tonight's naked-eye planets for a place: when and where to look, how bright, how far, and a
 * few live extras (Venus/Mercury phase, Saturn's ring tilt, Jupiter's Galilean moons).
 */
import * as A from 'astronomy-engine';

const KM_PER_AU = 149_597_870.7;
const C_KM_S = 299_792.458;
const ARCSEC = 206_264.8;
export type Place = { lat: number; lon: number };

export const PLANETS = [
  { body: A.Body.Mercury, name: 'Mercury', radiusKm: 2439.7, colour: '#c9bba6' },
  { body: A.Body.Venus, name: 'Venus', radiusKm: 6051.8, colour: '#fff1c9' },
  { body: A.Body.Mars, name: 'Mars', radiusKm: 3389.5, colour: '#ff8a5c' },
  { body: A.Body.Jupiter, name: 'Jupiter', radiusKm: 69_911, colour: '#f3d6a8' },
  { body: A.Body.Saturn, name: 'Saturn', radiusKm: 58_232, colour: '#efd28c' },
] as const;

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const compass = (az: number) => COMPASS[Math.round((((az % 360) + 360) % 360) / 45) % 8];

function hor(body: A.Body, t: Date, obs: A.Observer) {
  const eq = A.Equator(body, t, obs, true, true);
  const h = A.Horizon(t, obs, eq.ra, eq.dec, 'normal');
  return { alt: h.altitude, az: h.azimuth };
}

export type Visibility = 'evening' | 'morning' | 'all night' | 'not visible';

export function planetReport(now: Date, place: Place) {
  const obs = new A.Observer(place.lat, place.lon, 0);
  // tonight = this evening's sunset to tomorrow's sunrise (or the night in progress)
  const sunUp = hor(A.Body.Sun, now, obs).alt > -0.8;
  const sunset = (sunUp ? A.SearchRiseSet(A.Body.Sun, obs, -1, now, 1) : A.SearchRiseSet(A.Body.Sun, obs, -1, new Date(now.valueOf() - 18 * 3600e3), 1))?.date ?? now;
  const sunrise = A.SearchRiseSet(A.Body.Sun, obs, +1, sunset, 1)?.date ?? new Date(sunset.valueOf() + 12 * 3600e3);
  // sample the night every 15 minutes while the Sun is 6°+ down (planets show in twilight)
  const samples: Date[] = [];
  for (let t = sunset.valueOf(); t <= sunrise.valueOf(); t += 15 * 60_000) {
    const d = new Date(t);
    if (hor(A.Body.Sun, d, obs).alt < -6) samples.push(d);
  }

  return PLANETS.map((p) => {
    const t = A.MakeTime(now);
    const ill = A.Illumination(p.body, t);
    const distAu = A.GeoVector(p.body, t, true).Length();
    const j2000 = A.Equator(p.body, t, obs, false, true);
    const elong = A.AngleFromSun(p.body, t);

    // when is it at least 10° up in a darkish sky tonight?
    const up = samples.filter((d) => hor(p.body, d, obs).alt > 10);
    let best: { t: Date; alt: number; az: number } | null = null;
    for (const d of up) {
      const h = hor(p.body, d, obs);
      if (!best || h.alt > best.alt) best = { t: d, ...h };
    }
    let vis: Visibility = 'not visible';
    if (up.length && samples.length) {
      const first = up[0].valueOf() - samples[0].valueOf() < 20 * 60_000;
      const last = samples[samples.length - 1].valueOf() - up[up.length - 1].valueOf() < 20 * 60_000;
      vis = first && last ? 'all night' : first || up[up.length - 1].valueOf() < (samples[0].valueOf() + samples[samples.length - 1].valueOf()) / 2 ? 'evening' : 'morning';
    }
    const window = up.length ? { from: up[0], to: new Date(up[up.length - 1].valueOf() + 15 * 60_000) } : null;
    const rise = A.SearchRiseSet(p.body, obs, +1, now, 1)?.date ?? null;
    const set = A.SearchRiseSet(p.body, obs, -1, now, 1)?.date ?? null;

    return {
      name: p.name,
      colour: p.colour,
      magnitude: ill.mag,
      /** fraction of the disc lit (interesting for Mercury and Venus) */
      phase: ill.phase_fraction,
      ringTilt: p.body === A.Body.Saturn ? ill.ring_tilt : null,
      distanceKm: distAu * KM_PER_AU,
      lightMinutes: (distAu * KM_PER_AU) / C_KM_S / 60,
      diameterArcsec: 2 * Math.atan(p.radiusKm / (distAu * KM_PER_AU)) * ARCSEC,
      constellation: A.Constellation(j2000.ra, j2000.dec).name,
      elongation: elong,
      visibility: vis,
      window,
      best: best ? { ...best, dir: compass(best.az) } : null,
      now: hor(p.body, now, obs),
      rise,
      set,
    };
  });
}

/**
 * Jupiter's four Galilean moons as seen from Earth right now: offsets from Jupiter's centre in
 * Jupiter radii, x towards celestial west (+) / east (−), y towards north. Moons behind Jupiter are flagged.
 */
export function galileanMoons(now: Date) {
  const t = A.MakeTime(now);
  const jv = A.GeoVector(A.Body.Jupiter, t, true);
  const dist = jv.Length();
  const ra = Math.atan2(jv.y, jv.x), dec = Math.asin(jv.z / dist);
  const east = [-Math.sin(ra), Math.cos(ra), 0];
  const north = [-Math.sin(dec) * Math.cos(ra), -Math.sin(dec) * Math.sin(ra), Math.cos(dec)];
  const los = [jv.x / dist, jv.y / dist, jv.z / dist];
  const jm = A.JupiterMoons(t);
  const rJ = 71_492 / KM_PER_AU; // equatorial radius in AU
  return (['io', 'europa', 'ganymede', 'callisto'] as const).map((k) => {
    const s = jm[k];
    const v = [s.x, s.y, s.z];
    const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const x = -dot(v, east) / rJ; // + = west, so east appears on the left with north up
    const y = dot(v, north) / rJ;
    const behind = dot(v, los) > 0 && Math.hypot(x, y) < 1;
    const inFront = dot(v, los) < 0 && Math.hypot(x, y) < 1;
    return { name: k[0].toUpperCase() + k.slice(1), x, y, behind, inFront };
  });
}
