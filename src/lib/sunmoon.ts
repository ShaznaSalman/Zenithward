/**
 * Live facts about the Sun and Moon for a place and moment, for the Learn lessons.
 * All from astronomy-engine (the same model as the rest of the site).
 */
import * as A from 'astronomy-engine';
import { getMoonInfo } from './moon';

const KM_PER_AU = 149_597_870.7;
const C_KM_S = 299_792.458;
const MOON_RADIUS_KM = 1737.4;
const SUN_RADIUS_KM = 695_700;
export type Place = { lat: number; lon: number };

const startOfLocalDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const QUARTER_NAMES = ['New Moon', 'First Quarter', 'Full Moon', 'Last Quarter'];

function horizontal(body: A.Body, t: Date, obs: A.Observer) {
  const eq = A.Equator(body, t, obs, true, true);
  const h = A.Horizon(t, obs, eq.ra, eq.dec, 'normal');
  return { alt: h.altitude, az: h.azimuth };
}
function constellationOf(body: A.Body, t: Date, obs: A.Observer) {
  const j2000 = A.Equator(body, t, obs, false, true);
  return A.Constellation(j2000.ra, j2000.dec).name;
}

export function moonReport(now: Date, place: Place) {
  const obs = new A.Observer(place.lat, place.lon, 0);
  const info = getMoonInfo(now);
  const lib = A.Libration(now);
  const angle = A.MoonPhase(now);
  const day0 = startOfLocalDay(now);

  const quarters: { name: string; time: Date }[] = [];
  let q = A.SearchMoonQuarter(now);
  for (let i = 0; i < 4; i++) {
    quarters.push({ name: QUARTER_NAMES[q.quarter], time: q.time.date });
    q = A.NextMoonQuarter(q);
  }

  const apsides: { kind: 'Perigee' | 'Apogee'; time: Date; km: number }[] = [];
  let ap = A.SearchLunarApsis(now);
  for (let i = 0; i < 2; i++) {
    apsides.push({ kind: ap.kind === 0 ? 'Perigee' : 'Apogee', time: ap.time.date, km: ap.dist_km });
    ap = A.NextLunarApsis(ap);
  }

  const firstRise = A.SearchRiseSet(A.Body.Moon, obs, +1, day0, 2)?.date ?? null;
  // the Moon skips one moonrise (or moonset) about once a month, when it falls just after midnight
  const rise = firstRise && firstRise.valueOf() - day0.valueOf() < 86_400_000 ? firstRise : null;
  const set = A.SearchRiseSet(A.Body.Moon, obs, -1, day0, 1)?.date ?? null;
  const riseTomorrow = rise ? A.SearchRiseSet(A.Body.Moon, obs, +1, new Date(rise.valueOf() + 3600e3), 2)?.date ?? null : null;
  const eclipse = A.SearchLunarEclipse(now);

  return {
    ...info,
    angle,
    waxing: angle < 180,
    distanceKm: lib.dist_km,
    lightSeconds: lib.dist_km / C_KM_S,
    /** apparent diameter in arcminutes */
    diameterArcmin: lib.diam_deg * 60,
    /** compared with the Moon at its average distance (384,400 km) */
    sizeVsAverage: 384_400 / lib.dist_km - 1,
    libration: { lat: lib.elat, lon: lib.elon },
    constellation: constellationOf(A.Body.Moon, now, obs),
    position: horizontal(A.Body.Moon, now, obs),
    rise,
    nextRise: rise ? null : firstRise,
    set,
    /** minutes later the Moon rises tomorrow than today */
    riseDelayMin: rise && riseTomorrow ? Math.round((riseTomorrow.valueOf() - rise.valueOf()) / 60_000 - 1440) : null,
    quarters,
    apsides,
    nextEclipse: { kind: eclipse.kind as string, time: eclipse.peak.date },
    radiusKm: MOON_RADIUS_KM,
  };
}

export function sunReport(now: Date, place: Place) {
  const obs = new A.Observer(place.lat, place.lon, 0);
  const day0 = startOfLocalDay(now);
  const yesterday = new Date(day0.valueOf() - 86_400_000);

  const riseSet = (from: Date) => ({
    rise: A.SearchRiseSet(A.Body.Sun, obs, +1, from, 1)?.date ?? null,
    set: A.SearchRiseSet(A.Body.Sun, obs, -1, from, 1)?.date ?? null,
  });
  const today = riseSet(day0);
  const prev = riseSet(yesterday);
  const length = (r: { rise: Date | null; set: Date | null }) => (r.rise && r.set && r.set > r.rise ? (r.set.valueOf() - r.rise.valueOf()) / 60_000 : null);
  const dayMin = length(today);
  const prevMin = length(prev);

  const noon = A.SearchHourAngle(A.Body.Sun, obs, 0, day0, +1);
  // twilight: morning (Sun rising through the altitude) and evening (setting)
  const at = (alt: number, dir: 1 | -1) => A.SearchAltitude(A.Body.Sun, obs, dir, day0, 1, alt)?.date ?? null;
  const twilight = {
    astroDawn: at(-18, +1), nauticalDawn: at(-12, +1), civilDawn: at(-6, +1),
    civilDusk: at(-6, -1), nauticalDusk: at(-12, -1), astroDusk: at(-18, -1),
  };
  const golden = { morningEnd: at(6, +1), eveningStart: at(6, -1), blueMorningStart: at(-6, +1), blueMorningEnd: at(-4, +1), blueEveningStart: at(-4, -1), blueEveningEnd: at(-6, -1) };

  const earth = A.HelioVector(A.Body.Earth, now);
  const au = earth.Length();
  const apsis = A.SearchPlanetApsis(A.Body.Earth, now);
  const next2 = A.NextPlanetApsis(A.Body.Earth, apsis);
  const seasons = [now.getFullYear(), now.getFullYear() + 1].flatMap((y) => {
    const s = A.Seasons(y);
    return [
      { name: 'March equinox', time: s.mar_equinox.date },
      { name: 'June solstice', time: s.jun_solstice.date },
      { name: 'September equinox', time: s.sep_equinox.date },
      { name: 'December solstice', time: s.dec_solstice.date },
    ];
  });
  const pos = horizontal(A.Body.Sun, now, obs);

  return {
    ...today,
    noon: noon.time.date,
    noonAltitude: noon.hor.altitude,
    dayLengthMin: dayMin,
    dayChangeMin: dayMin != null && prevMin != null ? dayMin - prevMin : null,
    twilight,
    golden,
    position: pos,
    /** length of the shadow of a 1 m stick right now */
    shadowPerMetre: pos.alt > 0.5 ? 1 / Math.tan((pos.alt * Math.PI) / 180) : null,
    distanceKm: au * KM_PER_AU,
    distanceAu: au,
    lightMinutes: (au * KM_PER_AU) / C_KM_S / 60,
    diameterArcmin: ((2 * Math.atan(SUN_RADIUS_KM / (au * KM_PER_AU)) * 180) / Math.PI) * 60,
    apsides: [apsis, next2].map((a) => ({ kind: a.kind === 0 ? 'Perihelion' : 'Aphelion', time: a.time.date, km: a.dist_km })),
    constellation: constellationOf(A.Body.Sun, now, obs),
    nextSeason: seasons.find((s) => s.time > now)!,
  };
}

/** Sun altitude through a local day (every 10 minutes), for the day-arc chart. */
export function sunCurve(day: Date, place: Place) {
  const obs = new A.Observer(place.lat, place.lon, 0);
  const d0 = startOfLocalDay(day);
  const pts: { t: Date; alt: number }[] = [];
  for (let m = 0; m <= 1440; m += 10) {
    const t = new Date(d0.valueOf() + m * 60_000);
    pts.push({ t, alt: horizontal(A.Body.Sun, t, obs).alt });
  }
  return pts;
}

export function solsticeDates(year: number) {
  const s = A.Seasons(year);
  return { june: s.jun_solstice.date, december: s.dec_solstice.date };
}
