/**
 * The sky above an observer, computed rather than drawn: stars (HYG catalogue via d3-celestial,
 * magnitude ≤ 5), constellation figures, the Sun, Moon and naked-eye planets.
 *
 * Positions are J2000 catalogue coordinates rotated to the observer's horizon with astronomy-engine,
 * which applies precession, nutation and sidereal time; altitudes include standard atmospheric
 * refraction. Accuracy is well under 0.1°, far finer than the chart can show.
 *
 * Projection: azimuthal equidistant, zenith at the centre, horizon at radius 100, north up and
 * east on the left (the view when lying on your back with your head to the north).
 */
import * as Astronomy from 'astronomy-engine';
import stars from '../data/sky/stars.json';
import constellations from '../data/sky/constellations.json';

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
export const HORIZON_R = 100;

/** RA°, Dec°, mag, B−V, proper name ('' if none), designation 'α|Lyr' (Bayer/Flamsteed | constellation) */
export type Star = [number, number, number, number, string?, string?];
export const STARS = stars as Star[];
export const LINES = constellations.lines as [number, number][][][];
/** name, RA°, Dec°, rank (1 = major), abbreviation, genitive */
export const LABELS = constellations.labels as [string, number, number, number, string, string][];

/** Unit vectors in the J2000 equatorial frame, computed once. */
export const unit = (raDeg: number, decDeg: number) => {
  const a = raDeg * D2R, d = decDeg * D2R;
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)] as const;
};
export const STAR_V = STARS.map(([ra, dec]) => unit(ra, dec));
export const LINE_V = LINES.map((c) => c.map((ln) => ln.map(([ra, dec]) => unit(ra, dec))));
export const LABEL_V = LABELS.map(([, ra, dec]) => unit(ra, dec));

/** "α|Lyr" → "α Lyrae" */
const GEN = Object.fromEntries(LABELS.map((l) => [l[4], l[5]]));
export const designation = (d?: string) => {
  if (!d) return '';
  const [k, c] = d.split('|');
  return `${k} ${GEN[c] ?? c}`;
};

export interface Horizontal { alt: number; az: number }

/**
 * Returns a converter from J2000 RA/Dec (degrees) to apparent altitude/azimuth (degrees, azimuth
 * from north through east) for this place and moment.
 */
export function horizonFrame(date: Date, lat: number, lon: number) {
  const time = Astronomy.MakeTime(date);
  const observer = new Astronomy.Observer(lat, lon, 0);
  const m = Astronomy.Rotation_EQJ_HOR(time, observer).rot;
  // Horizontal frame: x = north, y = west, z = zenith
  const fromVec = (v: readonly [number, number, number]): Horizontal => {
    const x = m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2];
    const y = m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2];
    const z = m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2];
    const geo = Math.asin(Math.max(-1, Math.min(1, z))) * R2D;
    const alt = geo > -1 ? geo + Astronomy.Refraction('normal', geo) : geo;
    return { alt, az: (Math.atan2(-y, x) * R2D + 360) % 360 };
  };
  return { time, observer, m, fromVec, fromRaDec: (raDeg: number, decDeg: number) => fromVec(unit(raDeg, decDeg)) };
}

/** Chart coordinates (horizon radius 100) of an altitude/azimuth. */
export function project({ alt, az }: Horizontal) {
  const r = ((90 - alt) / 90) * HORIZON_R;
  return { x: -Math.sin(az * D2R) * r, y: -Math.cos(az * D2R) * r };
}

export type SkyPhase = 'Daylight' | 'Civil twilight' | 'Nautical twilight' | 'Astronomical twilight' | 'Night';
/** sunAlt is apparent (refraction included), so sunrise/sunset is when the centre is one semi-diameter (0.27°) down. */
export const phaseOf = (sunAlt: number): SkyPhase =>
  sunAlt > -0.27 ? 'Daylight' : sunAlt > -6 ? 'Civil twilight' : sunAlt > -12 ? 'Nautical twilight' : sunAlt > -18 ? 'Astronomical twilight' : 'Night';

/** Approximate naked-eye limiting magnitude at the zenith for a given Sun altitude (dark rural site). */
export function limitingMag(sunAlt: number) {
  const pts: [number, number][] = [[-18, 5.0], [-15, 4.3], [-12, 3.2], [-9, 1.8], [-6, 0.5], [-3, -1], [0, -2]];
  if (sunAlt <= -18) return 5.0;
  if (sunAlt >= 0) return -2;
  for (let i = 1; i < pts.length; i++) {
    const [a1, m1] = pts[i - 1], [a2, m2] = pts[i];
    if (sunAlt <= a2) return m1 + ((sunAlt - a1) / (a2 - a1)) * (m2 - m1);
  }
  return -2;
}

/** Atmospheric extinction: extra magnitudes lost near the horizon (k = 0.25 mag per airmass). */
export const extinction = (alt: number) => {
  const h = Math.max(alt, 0.5);
  const airmass = 1 / (Math.sin((h + 244 / (165 + 47 * h ** 1.1)) * D2R)); // Pickering 2002
  return 0.25 * (airmass - 1);
};

export const starColour = (bv: number, red: boolean) =>
  red ? '#ff5a4a' : bv < 0 ? '#b5ccff' : bv < 0.3 ? '#dbe5ff' : bv < 0.6 ? '#ffffff' : bv < 1.0 ? '#fff0d6' : bv < 1.4 ? '#ffd6a8' : '#ffbb88';

const BODIES = [
  { body: Astronomy.Body.Sun, name: 'Sun' },
  { body: Astronomy.Body.Moon, name: 'Moon' },
  { body: Astronomy.Body.Mercury, name: 'Mercury' },
  { body: Astronomy.Body.Venus, name: 'Venus' },
  { body: Astronomy.Body.Mars, name: 'Mars' },
  { body: Astronomy.Body.Jupiter, name: 'Jupiter' },
  { body: Astronomy.Body.Saturn, name: 'Saturn' },
] as const;

export interface BodyPos extends Horizontal { name: string; mag: number }
export interface SkyState {
  sunAlt: number;
  phase: SkyPhase;
  limitingMag: number;
  moonLit: number;
  bodies: BodyPos[];
  starsShown: number;
}

/** Positions of the Sun, Moon and planets, apparent and refraction-corrected. */
export function bodies(date: Date, lat: number, lon: number): BodyPos[] {
  const time = Astronomy.MakeTime(date);
  const observer = new Astronomy.Observer(lat, lon, 0);
  return BODIES.map(({ body, name }) => {
    const eq = Astronomy.Equator(body, time, observer, true, true);
    const h = Astronomy.Horizon(time, observer, eq.ra, eq.dec, 'normal');
    return { name, alt: h.altitude, az: h.azimuth, mag: Astronomy.Illumination(body, time).mag };
  });
}

function lerpHex(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
}

/** Sky colour (zenith, horizon) by Sun altitude. */
export function skyColours(sunAlt: number, red: boolean): [string, string] {
  const stops: [number, string, string][] = red
    ? [[-18, '#0a0000', '#140202'], [-6, '#1c0303', '#2a0606'], [0, '#300808', '#401010']]
    : [[-18, '#060a1a', '#0d1430'], [-12, '#0a1230', '#16224a'], [-6, '#16275a', '#2d3f7a'], [0, '#3d5ea0', '#7d8fbf'], [10, '#4f7cc4', '#a9bede']];
  if (sunAlt <= stops[0][0]) return [stops[0][1], stops[0][2]];
  for (let i = 1; i < stops.length; i++) {
    if (sunAlt <= stops[i][0]) {
      const t = (sunAlt - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
      return [lerpHex(stops[i - 1][1], stops[i][1], t), lerpHex(stops[i - 1][2], stops[i][2], t)];
    }
  }
  const last = stops[stops.length - 1];
  return [last[1], last[2]];
}

/**
 * Draws the sky onto a square canvas whose CSS box matches an SVG with viewBox "-120 -120 240 240"
 * (so the horizon circle is radius 100 in both).
 */
export function drawSky(canvas: HTMLCanvasElement, date: Date, lat: number, lon: number): SkyState {
  const red = document.documentElement.dataset.theme === 'red';
  const css = canvas.clientWidth || 480;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(css * dpr)) { canvas.width = canvas.height = Math.round(css * dpr); }
  const ctx = canvas.getContext('2d')!;
  const k = canvas.width / 240; // device pixels per chart unit
  ctx.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height / 2);
  ctx.clearRect(-120, -120, 240, 240);

  const frame = horizonFrame(date, lat, lon);
  const planets = bodies(date, lat, lon);
  const sun = planets[0];
  const moon = planets[1];
  const lm = limitingMag(sun.alt);
  const dark = Math.max(0, Math.min(1, (-sun.alt - 2) / 12)); // 0 in daylight → 1 by nautical dusk

  // Sky disc, with a glow toward the Sun when it is near or above the horizon
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, HORIZON_R, 0, Math.PI * 2);
  ctx.clip();
  const [zen, hor] = skyColours(sun.alt, red);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, HORIZON_R);
  g.addColorStop(0, zen);
  g.addColorStop(1, hor);
  ctx.fillStyle = g;
  ctx.fillRect(-HORIZON_R, -HORIZON_R, HORIZON_R * 2, HORIZON_R * 2);
  if (sun.alt > -18) {
    const p = project({ alt: Math.max(sun.alt, 0), az: sun.az });
    const strength = Math.max(0, Math.min(1, (sun.alt + 18) / 18));
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 70);
    glow.addColorStop(0, red ? `rgba(120,20,10,${0.5 * strength})` : `rgba(255,170,110,${0.45 * strength})`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-HORIZON_R, -HORIZON_R, HORIZON_R * 2, HORIZON_R * 2);
  }

  // Constellation figures
  if (dark > 0) {
    ctx.strokeStyle = red ? `rgba(200,40,30,${0.35 * dark})` : `rgba(142,168,255,${0.28 * dark})`;
    ctx.lineWidth = 0.32;
    ctx.beginPath();
    for (const c of LINE_V) for (const ln of c) {
      let prev: Horizontal | null = null;
      for (const v of ln) {
        const h = frame.fromVec(v);
        if (prev && (prev.alt > -20 || h.alt > -20)) {
          const a = project(prev), b = project(h);
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
        prev = h;
      }
    }
    ctx.stroke();

    ctx.fillStyle = red ? `rgba(220,60,50,${0.55 * dark})` : `rgba(160,178,230,${0.5 * dark})`;
    ctx.font = '500 3.3px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    LABEL_V.forEach((v, i) => {
      if (LABELS[i][3] > 2) return; // keep the chart readable: major constellations only
      const h = frame.fromVec(v);
      if (h.alt < 10) return;
      const p = project(h);
      ctx.fillText(LABELS[i][0].toUpperCase(), p.x, p.y);
    });
  }

  // Stars
  let shown = 0;
  ctx.textAlign = 'left';
  ctx.font = '500 3.4px system-ui, sans-serif';
  STAR_V.forEach((v, i) => {
    const h = frame.fromVec(v);
    if (h.alt < 0) return;
    const [, , mag, bv, name] = STARS[i];
    const m = mag + extinction(h.alt);
    if (m > lm) return;
    const p = project(h);
    const r = Math.min(2.4, Math.max(0.32, 1.85 - 0.31 * mag));
    ctx.globalAlpha = Math.max(0.3, Math.min(1, (lm - m) / 1.5 + 0.3));
    ctx.fillStyle = starColour(bv, red);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    if (name && (mag < 1.7 || name === 'Polaris') && h.alt > 3) {
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = red ? '#e05040' : '#c9d3f0';
      ctx.fillText(name, p.x + r + 1, p.y + 1.2);
    }
    shown++;
  });
  ctx.globalAlpha = 1;

  // Planets, then the Moon and Sun on top
  ctx.font = '600 3.6px system-ui, sans-serif';
  for (const b of planets.slice(2)) {
    if (b.alt < 0 || b.mag > lm + 1) continue;
    const p = project(b);
    ctx.fillStyle = red ? '#ff6a50' : '#ffe2a0';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = red ? 'rgba(255,90,70,0.6)' : 'rgba(255,226,160,0.6)';
    ctx.lineWidth = 0.3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillText(b.name, p.x + 4, p.y + 1.3);
  }

  const moonLit = Astronomy.Illumination(Astronomy.Body.Moon, frame.time).phase_fraction;
  if (moon.alt > -0.5) {
    const p = project(moon);
    const s = project(sun);
    drawMoon(ctx, p.x, p.y, 3.4, moonLit, Math.atan2(s.y - p.y, s.x - p.x), red);
    ctx.fillStyle = red ? '#ff6a50' : '#e8ecf8';
    ctx.fillText(`Moon ${Math.round(moonLit * 100)}%`, p.x + 5, p.y + 1.3);
  }
  if (sun.alt > -0.27) {
    const p = project(sun);
    ctx.fillStyle = red ? '#ff4a30' : '#ffd36b';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText('Sun', p.x + 5, p.y + 1.3);
  }
  ctx.restore();

  return { sunAlt: sun.alt, phase: phaseOf(sun.alt), limitingMag: lm, moonLit, bodies: planets, starsShown: shown };
}

/** Moon disc with its lit side turned toward the Sun's direction on the chart. */
export function drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, lit: number, toSun: number, red: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(toSun);
  ctx.fillStyle = red ? '#3a0a08' : '#2a3048';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = red ? '#ff6a50' : '#f1f1ea';
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false); // lit limb (toward the Sun)
  const rx = r * Math.abs(2 * lit - 1);
  if (lit >= 0.5) ctx.ellipse(0, 0, rx, r, 0, Math.PI / 2, (3 * Math.PI) / 2, false); // gibbous: terminator bulges away
  else ctx.ellipse(0, 0, rx, r, 0, Math.PI / 2, -Math.PI / 2, true); // crescent
  ctx.fill();
  ctx.restore();
}
