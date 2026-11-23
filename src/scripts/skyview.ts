/**
 * Sky View: a full-screen, point-and-identify planetarium.
 *
 * - Look around by dragging (or arrow keys) and zoom with the wheel / a pinch: stereographic projection.
 * - "Point": follows the phone's orientation sensors (compass + gyroscope), so the screen shows the part
 *   of the sky the phone is aimed at.
 * - "Camera": draws the chart over the live rear-camera image (rectilinear projection matched to the lens).
 * - Tap anything for details; "Find" guides you to an object with on-screen arrows until it is centred.
 * - "Align": centre a known object and correct the compass, whose error is often 5–20°.
 *
 * Frames: horizon vectors are ENU (x = east, y = north, z = up). Catalogue positions are rotated to the
 * horizon with astronomy-engine (precession, nutation, refraction); see src/lib/skychart.ts.
 */
import * as Astronomy from 'astronomy-engine';
import targetsData from '../data/targets.json';
import {
  STARS, STAR_V, LINE_V, LABELS, LABEL_V, horizonFrame, limitingMag, extinction, starColour, drawMoon, phaseOf, designation, skyColours,
  type Horizontal,
} from '../lib/skychart';
import { parseRA, parseDec, compass } from '../lib/sky';
import { getLocation, coordText } from '../lib/location';

type V3 = [number, number, number];
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const enu = (alt: number, az: number): V3 => [Math.cos(alt * D2R) * Math.sin(az * D2R), Math.cos(alt * D2R) * Math.cos(az * D2R), Math.sin(alt * D2R)];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rotZ = (v: V3, deg: number): V3 => { const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R); return [v[0] * c + v[1] * s, -v[0] * s + v[1] * c, v[2]]; };
const wrap180 = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const altAzOf = (v: V3): Horizontal => ({ alt: Math.asin(clamp(v[2], -1, 1)) * R2D, az: (Math.atan2(v[0], v[1]) * R2D + 360) % 360 });
const hhmm = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/* ------------------------------------------------------------------ objects */

type Kind = 'star' | 'planet' | 'moon' | 'sun' | 'target';
interface SkyObj {
  key: string;
  kind: Kind;
  name: string;
  sub: string;
  mag: number | null;
  /** J2000 RA/Dec (degrees) for fixed objects */
  ra?: number;
  dec?: number;
  body?: Astronomy.Body;
  targetId?: string;
  extra?: string;
}

const TARGETS = targetsData.targets.map((t) => ({ ...t, raDeg: parseRA(t.ra) * 15, decDeg: parseDec(t.dec) }));
const BODY_LIST: { body: Astronomy.Body; name: string; kind: Kind }[] = [
  { body: Astronomy.Body.Sun, name: 'Sun', kind: 'sun' },
  { body: Astronomy.Body.Moon, name: 'Moon', kind: 'moon' },
  { body: Astronomy.Body.Mercury, name: 'Mercury', kind: 'planet' },
  { body: Astronomy.Body.Venus, name: 'Venus', kind: 'planet' },
  { body: Astronomy.Body.Mars, name: 'Mars', kind: 'planet' },
  { body: Astronomy.Body.Jupiter, name: 'Jupiter', kind: 'planet' },
  { body: Astronomy.Body.Saturn, name: 'Saturn', kind: 'planet' },
];

function starObj(i: number): SkyObj {
  const [ra, dec, mag, , name, des] = STARS[i];
  const d = designation(des);
  return { key: `s${i}`, kind: 'star', name: name || d || 'Star', sub: name && d ? d : 'Star', mag, ra, dec };
}
const bodyObj = (j: number): SkyObj => ({ key: `b${j}`, kind: BODY_LIST[j].kind, name: BODY_LIST[j].name, sub: BODY_LIST[j].kind === 'planet' ? 'Planet' : BODY_LIST[j].kind === 'moon' ? 'Earth’s Moon' : 'Our star', mag: null, body: BODY_LIST[j].body });
const targetObj = (k: number): SkyObj => {
  const t = TARGETS[k];
  return { key: `t${k}`, kind: 'target', name: t.name, sub: `${t.catalog} · ${t.type} in ${t.constellation}`, mag: t.mag ?? null, ra: t.raDeg, dec: t.decDeg, targetId: t.id, extra: `${t.size} · ${t.equipment}` };
};

/** Searchable list: Sun, Moon, planets, named stars, atlas targets. */
const SEARCH: SkyObj[] = [
  ...BODY_LIST.map((_, j) => bodyObj(j)),
  ...TARGETS.map((_, k) => targetObj(k)),
  ...STARS.map((s, i) => (s[4] ? starObj(i) : null)).filter((o): o is SkyObj => !!o),
];

/* ------------------------------------------------------------------ main */

export function initSkyView(root: HTMLElement) {
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector(sel) as T;
  const canvas = $<HTMLCanvasElement>('#sv-canvas');
  const ctx = canvas.getContext('2d')!;
  const video = $<HTMLVideoElement>('#sv-video');
  const info = $('#sv-info');
  const guide = $('#sv-guide');
  const guideText = $('#sv-guide-text');
  const setGuide = (html: string) => { if (guideText.innerHTML !== html) guideText.innerHTML = html; };
  const toastEl = $('#sv-toast');
  const findPanel = $('#sv-find');
  const findInput = $<HTMLInputElement>('#sv-find-input');
  const findList = $('#sv-find-list');
  const layersPanel = $('#sv-layers');
  const btnPoint = $<HTMLButtonElement>('[data-act="point"]');
  const btnCam = $<HTMLButtonElement>('[data-act="camera"]');

  const store = {
    get: <T>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v == null ? d : (JSON.parse(v) as T); } catch { return d; } },
    set: (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };

  const view = { az: 180, alt: 35, fov: 100 };
  let fovTarget = view.fov; // the wheel eases view.fov towards this
  let inertia: { az: number; alt: number } | null = null; // deg per ms after a flick
  let selT0 = 0; // when the current selection was made (for its ring animation)
  const layers = { lines: true, labels: true, grid: false, targets: true, ground: true, milkyway: true, ...store.get('sv-layers', {}) };
  let alignOffset = store.get('sv-align', 0); // degrees added to the sensor azimuth
  let camFov = store.get('sv-camfov', 66); // field of view across the long side of the camera image
  let timeOffset = 0; // minutes from now
  // "Play": time runs forward at one of these rates (sky minutes per real second)
  const SPEEDS = [{ m: 2, label: '2 min/s' }, { m: 10, label: '10 min/s' }, { m: 60, label: '1 h/s' }];
  let speedIdx = store.get('sv-speed', 1);
  let playing = false;
  let lastTick = 0, lastInfo = 0;
  let sensors = false;
  let camera = false;
  let relativeCompass = false;
  let selected: SkyObj | null = null;
  let finding: SkyObj | null = null;
  let anim: { from: Horizontal; to: Horizontal; t0: number } | null = null;

  // camera basis in ENU: forward, right, up
  let F: V3 = enu(view.alt, view.az), R: V3 = [1, 0, 0], U: V3 = [0, 0, 1];
  let sensF: V3 | null = null, sensU: V3 | null = null; // latest sensor targets (before smoothing)

  /* ---------- positions (recomputed every 10 s or when the time changes) */
  const loc = getLocation();
  let date = new Date();
  let starV: V3[] = [];
  let starAlt = new Float32Array(STARS.length);
  let lineV: V3[][][] = [];
  let labelV: V3[] = [];
  let bodyPos: { v: V3; alt: number; az: number; mag: number }[] = [];
  let targetV: V3[] = [];
  let sunV: V3 = [0, 0, -1];
  let sunAlt = -90;
  let lm = 5;
  let moonLit = 0;
  /** ENU direction → galactic (x toward the galactic centre), for drawing the Milky Way */
  let G: number[][] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  /** Sun/Moon/planet J2000 positions; refreshed every few minutes of sky time, rotated to the horizon every frame */
  let bodyEq: { ra: number; dec: number; mag: number }[] = [];
  let bodyEqAt = -Infinity;

  // J2000 equatorial → galactic (IAU)
  const EQ2GAL = [
    [-0.0548755604, -0.8734370902, -0.4838350155],
    [0.4941094279, -0.44482963, 0.7469822445],
    [-0.867666149, -0.1980763734, 0.4559837762],
  ];

  function compute() {
    date = new Date(Date.now() + timeOffset * 60_000);
    const fr = horizonFrame(date, loc.lat, loc.lon);
    const toEnu = (h: Horizontal) => enu(h.alt, h.az);
    starV = STAR_V.map((v, i) => { const h = fr.fromVec(v); starAlt[i] = h.alt; return toEnu(h); });
    lineV = LINE_V.map((c) => c.map((ln) => ln.map((v) => toEnu(fr.fromVec(v)))));
    labelV = LABEL_V.map((v) => toEnu(fr.fromVec(v)));
    targetV = TARGETS.map((t) => toEnu(fr.fromRaDec(t.raDeg, t.decDeg)));

    if (Math.abs(date.getTime() - bodyEqAt) > 3 * 60_000) {
      const observer = new Astronomy.Observer(loc.lat, loc.lon, 0);
      bodyEq = BODY_LIST.map(({ body }) => {
        const eq = Astronomy.Equator(body, fr.time, observer, false, true); // topocentric, J2000 axes
        return { ra: eq.ra * 15, dec: eq.dec, mag: Astronomy.Illumination(body, fr.time).mag };
      });
      moonLit = Astronomy.Illumination(Astronomy.Body.Moon, fr.time).phase_fraction;
      bodyEqAt = date.getTime();
    }
    bodyPos = bodyEq.map((b) => { const h = fr.fromRaDec(b.ra, b.dec); return { v: toEnu(h), alt: h.alt, az: h.az, mag: b.mag }; });
    sunV = bodyPos[0].v;
    sunAlt = bodyPos[0].alt;
    lm = limitingMag(sunAlt);

    // G = EQ2GAL · M · P, where P maps ENU to the horizon frame (north, west, up) and M undoes the EQJ→HOR rotation
    const m = fr.m;
    const P3 = [[0, 1, 0], [-1, 0, 0], [0, 0, 1]];
    const MP = [0, 1, 2].map((j) => [0, 1, 2].map((k) => m[j][0] * P3[0][k] + m[j][1] * P3[1][k] + m[j][2] * P3[2][k]));
    G = [0, 1, 2].map((i) => [0, 1, 2].map((k) => EQ2GAL[i][0] * MP[0][k] + EQ2GAL[i][1] * MP[1][k] + EQ2GAL[i][2] * MP[2][k]));

    const off = Math.round(Math.abs(timeOffset));
    const offParts = [off >= 60 ? `${Math.floor(off / 60)} h` : '', off % 60 ? `${off % 60} min` : ''].filter(Boolean).join(' ');
    const offText = off ? `${timeOffset > 0 ? '+' : '−'}${offParts} · ` : '';
    setText('#sv-clock', hhmm(date));
    setText('#sv-when', `${offText}${date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} · ${phaseOf(sunAlt)}`);
    // while playing, refresh an open info card once a second rather than every frame
    const t = performance.now();
    if (selected && (!playing || t - lastInfo > 1000)) { lastInfo = t; showInfo(selected, false); }
    draw();
  }

  const textCache = new Map<string, string>();
  function setText(sel: string, t: string) {
    if (textCache.get(sel) === t) return;
    textCache.set(sel, t);
    const el = root.querySelector(sel);
    if (el) el.textContent = t;
  }

  /** Current ENU vector of an object */
  function vecOf(o: SkyObj): V3 {
    if (o.kind === 'star') return starV[+o.key.slice(1)];
    if (o.kind === 'target') return targetV[+o.key.slice(1)];
    return bodyPos[+o.key.slice(1)].v;
  }

  /* ---------- projection */
  let W = 0, H = 0, dpr = 1;
  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    draw();
  }

  /** Focal length in CSS px for the camera overlay, from the video's real framing (object-fit: cover). */
  function cameraFocal() {
    const vw = video.videoWidth || 1080, vh = video.videoHeight || 1920;
    const cover = Math.max(W / vw, H / vh);
    return ((Math.max(vw, vh) * cover) / 2) / Math.tan((camFov / 2) * D2R);
  }

  type Proj = { p: (v: V3) => [number, number] | null; inv: (x: number, y: number) => V3; pxPerDeg: number };
  function projection(): Proj {
    const cx = W / 2, cy = H / 2;
    if (camera) {
      const f = cameraFocal();
      return {
        p: (v) => { const z = dot(v, F); if (z < 0.05) return null; return [cx + (f * dot(v, R)) / z, cy - (f * dot(v, U)) / z]; },
        inv: (x, y) => {
          const px = (x - cx) / f, py = -(y - cy) / f;
          return norm([R[0] * px + U[0] * py + F[0], R[1] * px + U[1] * py + F[1], R[2] * px + U[2] * py + F[2]]);
        },
        pxPerDeg: f * D2R,
      };
    }
    const s = Math.min(W, H) / 2 / (2 * Math.tan((view.fov / 4) * D2R));
    return {
      p: (v) => { const z = dot(v, F); if (z < -0.55) return null; const k = 2 / (1 + z); return [cx + s * k * dot(v, R), cy - s * k * dot(v, U)]; },
      inv: (x, y) => {
        const px = (x - cx) / s, py = -(y - cy) / s, r2 = px * px + py * py;
        const z = (4 - r2) / (4 + r2), k = (1 + z) / 2;
        return [R[0] * px * k + U[0] * py * k + F[0] * z, R[1] * px * k + U[1] * py * k + F[1] * z, R[2] * px * k + U[2] * py * k + F[2] * z];
      },
      pxPerDeg: s * D2R,
    };
  }

  /* ---------- view orientation */
  function setManualBasis() {
    F = enu(view.alt, view.az);
    R = [Math.cos(view.az * D2R), -Math.sin(view.az * D2R), 0];
    U = cross(R, F);
  }
  function centre(): Horizontal { return altAzOf(F); }

  /* ---------- drawing */
  const red = () => document.documentElement.dataset.theme === 'red';
  const sky = document.createElement('canvas');
  const sctx = sky.getContext('2d')!;
  const rgb = (c: string): V3 => (c.startsWith('#') ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g)!.slice(0, 3).map(Number)) as V3;
  const FONT = '"Instrument Sans", system-ui, sans-serif';

  type Hit = { x: number; y: number; o: () => SkyObj; pri: number };
  let hits: Hit[] = [];

  /* Milky Way brightness on a galactic-coordinate grid (l 0–359°, b −40…+40° in 0.5° steps), built once:
     a disc that thickens toward the bulge, brighter toward the centre in Sagittarius, the Great Rift dust
     lane from Cygnus to Sagittarius, and soft clumpy structure. */
  const MW_B = 161;
  const MW = (() => {
    const hash = (x: number, y: number) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
    const vnoise = (x: number, y: number, period: number) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const w = (n: number) => ((n % period) + period) % period;
      const s = (t: number) => t * t * (3 - 2 * t);
      const a = hash(w(xi), yi), b = hash(w(xi + 1), yi), c = hash(w(xi), yi + 1), d = hash(w(xi + 1), yi + 1);
      const u = s(xf), v = s(yf);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
    const t = new Float32Array(360 * MW_B);
    for (let bi = 0; bi < MW_B; bi++) {
      const b = -40 + bi * 0.5;
      for (let l = 0; l < 360; l++) {
        const L = l > 180 ? l - 360 : l;
        const width = 5 + 5 * Math.exp(-((L / 60) ** 2));
        const disc = Math.exp(-((b / width) ** 2));
        const along = 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.cos(L * D2R), 1.6);
        const bulge = 0.55 * Math.exp(-(L * L + (b * 1.6) ** 2) / (2 * 11 * 11));
        const rift = 0.6 * Math.exp(-(((b - 1.2) / 2) ** 2)) * Math.exp(-(((L - 18) / 32) ** 2));
        const fbm = 0.6 * vnoise(l / 12, b / 5, 30) + 0.3 * vnoise(l / 5, b / 2.2, 72) + 0.1 * vnoise(l / 2, b, 180);
        t[bi * 360 + l] = Math.min(1.2, (disc * along + bulge) * (1 - rift) * (0.5 + 0.75 * fbm));
      }
    }
    return t;
  })();

  function paintSky(P: Proj) {
    // low-resolution raster of the sky gradient, twilight glow, Milky Way and ground, scaled up smoothly
    const step = 5;
    const w = Math.ceil(W / step), h = Math.ceil(H / step);
    if (sky.width !== w || sky.height !== h) { sky.width = w; sky.height = h; }
    const img = sctx.createImageData(w, h);
    const isRed = red();
    const [zs, hs] = skyColours(sunAlt, isRed);
    const zen = rgb(zs), hor = rgb(hs);
    const glowAmt = clamp((sunAlt + 18) / 18, 0, 1);
    const glowCol: V3 = isRed ? [120, 20, 10] : [255, 170, 110];
    const day = clamp((sunAlt + 6) / 12, 0, 1);
    const ground: V3 = isRed ? [12, 2, 2] : [Math.round(8 + 30 * day), Math.round(10 + 34 * day), Math.round(13 + 26 * day)];
    const groundEdge: V3 = isRed ? [26, 5, 4] : [Math.round(20 + 40 * day), Math.round(24 + 44 * day), Math.round(34 + 36 * day)];
    // the Milky Way shows only in a dark sky, and washes out under a bright Moon
    const moon = bodyPos[1];
    const moonWash = moon && moon.alt > 0 ? moonLit * Math.min(1, moon.alt / 20) : 0;
    const mwAmt = layers.milkyway ? clamp((-sunAlt - 12) / 6, 0, 1) * (1 - 0.75 * moonWash) : 0;
    const mwCol: V3 = isRed ? [70, 10, 8] : [62, 68, 92];
    const sunH = norm([sunV[0], sunV[1], 0]);
    const g0 = G[0], g1 = G[1], g2 = G[2];
    const data = img.data;
    // the horizon is anti-aliased: pixels straddling it blend sky and ground by how much of each they
    // cover (one raster pixel spans this many radians), so the edge doesn't show stair-steps
    const eps = (step / P.pxPerDeg) * D2R;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const d = P.inv(i * step + step / 2, j * step + step / 2);
      const o = (j * w + i) * 4;
      let r = 0, g = 0, b = 0;
      const gt = layers.ground ? clamp(0.5 - d[2] / eps, 0, 1) : 0; // 1 = all ground
      let gr = 0, gg = 0, gb = 0;
      if (gt > 0) {
        const k = Math.min(1, Math.max(0, -d[2]) * 6); // a little lighter right at the horizon
        gr = groundEdge[0] + (ground[0] - groundEdge[0]) * k; gg = groundEdge[1] + (ground[1] - groundEdge[1]) * k; gb = groundEdge[2] + (ground[2] - groundEdge[2]) * k;
      }
      if (gt < 1) {
        const z = clamp(d[2], 0, 1);
        const t = Math.sqrt(z);
        r = hor[0] + (zen[0] - hor[0]) * t; g = hor[1] + (zen[1] - hor[1]) * t; b = hor[2] + (zen[2] - hor[2]) * t;
        if (glowAmt > 0) {
          const hz = Math.hypot(d[0], d[1]) || 1;
          const gl = glowAmt * (Math.pow(Math.max(0, dot(d, sunV)), 6) * 0.55 + 0.25 * Math.pow(1 - z, 4) * Math.max(0, (d[0] * sunH[0] + d[1] * sunH[1]) / hz));
          r += (glowCol[0] - r) * gl; g += (glowCol[1] - g) * gl; b += (glowCol[2] - b) * gl;
        }
        if (mwAmt > 0) {
          const gz = g2[0] * d[0] + g2[1] * d[1] + g2[2] * d[2];
          const bb = Math.asin(clamp(gz, -1, 1)) * R2D;
          if (bb > -40 && bb < 40) {
            const gx = g0[0] * d[0] + g0[1] * d[1] + g0[2] * d[2];
            const gy = g1[0] * d[0] + g1[1] * d[1] + g1[2] * d[2];
            const ll = ((Math.atan2(gy, gx) * R2D) % 360 + 360) % 360;
            const k = MW[Math.round((bb + 40) * 2) * 360 + (Math.round(ll) % 360)] * mwAmt * Math.sqrt(Math.min(1, z * 5));
            r += mwCol[0] * k; g += mwCol[1] * k; b += mwCol[2] * k;
          }
        }
      }
      if (gt > 0) { r += (gr - r) * gt; g += (gg - g) * gt; b += (gb - b) * gt; }
      data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 255;
    }
    sctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sky, 0, 0, w * step, h * step);
  }

  /** Soft glow sprites, one per colour, drawn additively for bright stars and planets. */
  const sprites = new Map<string, HTMLCanvasElement>();
  function glowSprite(col: string) {
    let s = sprites.get(col);
    if (s) return s;
    s = document.createElement('canvas');
    s.width = s.height = 64;
    const c = s.getContext('2d')!;
    const [r, g, b] = rgb(col);
    const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${r},${g},${b},0.9)`);
    grad.addColorStop(0.18, `rgba(${r},${g},${b},0.35)`);
    grad.addColorStop(0.5, `rgba(${r},${g},${b},0.08)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = grad;
    c.fillRect(0, 0, 64, 64);
    sprites.set(col, s);
    return s;
  }

  /** Labels are collected while drawing, then placed by priority so none overlap. */
  type Label = { text: string; x: number; y: number; gap: number; font: string; fill: string; pri: number; spacing?: string; centre?: boolean };
  let labels: Label[] = [];
  const widths = new Map<string, number>();
  function placeLabels(isRed: boolean) {
    const placed: [number, number, number, number][] = [];
    const free = (x: number, y: number, w: number, h: number) => {
      if (x < 4 || y < 4 || x + w > W - 4 || y + h > H - 4) return false;
      for (const p of placed) if (x < p[0] + p[2] && x + w > p[0] && y < p[1] + p[3] && y + h > p[1]) return false;
      return true;
    };
    ctx.lineJoin = 'round';
    ctx.strokeStyle = camera ? 'rgba(0,0,0,0.75)' : isRed ? 'rgba(8,0,0,0.85)' : 'rgba(4,6,16,0.8)';
    ctx.lineWidth = 3;
    ctx.textBaseline = 'middle';
    for (const l of labels.sort((a, b) => b.pri - a.pri)) {
      ctx.font = l.font;
      if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = l.spacing ?? '0px';
      const key = `${l.font}|${l.spacing}|${l.text}`;
      let w = widths.get(key);
      if (w == null) { w = ctx.measureText(l.text).width; widths.set(key, w); }
      const h = 14;
      // try right, left, above, below
      const spots: [number, number][] = l.centre
        ? [[l.x - w / 2, l.y - h / 2]]
        : [[l.x + l.gap, l.y - h / 2], [l.x - l.gap - w, l.y - h / 2], [l.x - w / 2, l.y - l.gap - h], [l.x - w / 2, l.y + l.gap]];
      const spot = spots.find(([x, y]) => free(x, y, w!, h));
      if (!spot) continue;
      placed.push([spot[0] - 2, spot[1], w + 4, h]);
      ctx.textAlign = 'left';
      ctx.strokeText(l.text, spot[0], spot[1] + h / 2);
      ctx.fillStyle = l.fill;
      ctx.fillText(l.text, spot[0], spot[1] + h / 2);
    }
    if ('letterSpacing' in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px';
    ctx.textBaseline = 'alphabetic';
  }

  /** Draws a polyline of ENU points, breaking where a point can't be projected or jumps across the screen. */
  function polyline(P: Proj, pts: V3[], clipGround = false) {
    let prev: [number, number] | null = null;
    let prevV: V3 | null = null;
    const seg = (v: V3) => {
      const p = P.p(v);
      if (p && prev && Math.abs(p[0] - prev[0]) < W && Math.abs(p[1] - prev[1]) < H) ctx.lineTo(p[0], p[1]);
      else if (p) ctx.moveTo(p[0], p[1]);
      prev = p;
    };
    for (const v of pts) {
      if (clipGround && prevV && (prevV[2] < 0) !== (v[2] < 0)) {
        // segment crosses the horizon: end (or start) it exactly on the horizon
        const t = prevV[2] / (prevV[2] - v[2]);
        const h = norm(lerp3(prevV, v, t));
        if (v[2] < 0) { seg(h); prev = null; } else { prev = null; seg(h); }
      }
      if (clipGround && v[2] < 0) { prev = null; prevV = v; continue; }
      seg(v);
      prevV = v;
    }
  }

  /** Constellation figure: segments stop short of each star, so the stars stand clear of the lines. */
  function figure(P: Proj, pts: V3[], gap: number) {
    for (let i = 1; i < pts.length; i++) {
      let a = pts[i - 1], b = pts[i];
      let gapA = gap, gapB = gap;
      if (layers.ground) {
        if (a[2] < 0 && b[2] < 0) continue;
        if (a[2] < 0) { a = norm(lerp3(a, b, a[2] / (a[2] - b[2]))); gapA = 0; }
        else if (b[2] < 0) { b = norm(lerp3(a, b, a[2] / (a[2] - b[2]))); gapB = 0; }
      }
      const pa = P.p(a), pb = P.p(b);
      if (!pa || !pb) continue;
      const dx = pb[0] - pa[0], dy = pb[1] - pa[1], L = Math.hypot(dx, dy);
      if (L < gapA + gapB + 2 || L > Math.max(W, H)) continue;
      const ux = dx / L, uy = dy / L;
      ctx.moveTo(pa[0] + ux * gapA, pa[1] + uy * gapA);
      ctx.lineTo(pb[0] - ux * gapB, pb[1] - uy * gapB);
    }
  }

  const PLANET_COL: Record<string, string> = { Mercury: '#d8cbb8', Venus: '#fff4d6', Mars: '#ff9466', Jupiter: '#ffe2b8', Saturn: '#f2d28a' };

  function render() {
    if (!W) return;
    const P = projection();
    const isRed = red();
    const accent = isRed ? '#ff4433' : '#a9bdff';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    hits = [];
    labels = [];
    const fovNow = camera ? camFov : view.fov;
    const zoom = clamp(Math.pow(90 / fovNow, 0.4), 0.75, 2.2);
    const dark = clamp((-sunAlt - 2) / 12, 0, 1);
    const vis = Math.max(dark, camera ? 1 : 0); // over a camera image the overlay stays visible
    const now = performance.now();

    if (!camera) paintSky(P);
    else { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, 0, W, H); }

    // alt/az grid
    if (layers.grid) {
      ctx.strokeStyle = isRed ? 'rgba(255,60,40,0.16)' : 'rgba(169,189,255,0.13)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      for (let a = 15; a < 90; a += 15) polyline(P, Array.from({ length: 121 }, (_, i) => enu(a, i * 3)));
      for (let z = 0; z < 360; z += 30) polyline(P, Array.from({ length: 31 }, (_, i) => enu(i * 3, z)));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // horizon: a soft glow under a fine line
    const horizon = Array.from({ length: 181 }, (_, i) => enu(0, i * 2));
    ctx.lineCap = 'round';
    ctx.strokeStyle = isRed ? 'rgba(255,70,50,0.12)' : 'rgba(169,189,255,0.1)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    polyline(P, horizon);
    ctx.stroke();
    ctx.strokeStyle = isRed ? 'rgba(255,70,50,0.6)' : 'rgba(205,216,255,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    polyline(P, horizon);
    ctx.stroke();
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].forEach((n, i) => {
      const p = P.p(enu(0, i * 45));
      if (!p) return;
      const major = n.length === 1;
      labels.push({ text: n, x: p[0], y: p[1] + 16, gap: 0, centre: true, pri: 100, font: `${major ? 700 : 600} ${major ? 14 : 11}px ${FONT}`, fill: major ? accent : isRed ? 'rgba(255,90,70,0.7)' : 'rgba(205,216,255,0.6)', spacing: '1px' });
    });

    // constellation figures and names
    if (layers.lines && vis > 0) {
      ctx.strokeStyle = isRed ? `rgba(220,50,40,${0.42 * vis})` : `rgba(150,172,240,${(camera ? 0.55 : 0.3) * vis})`;
      ctx.lineWidth = camera ? 1.3 : 0.9;
      ctx.beginPath();
      const gap = clamp(5 * zoom, 3, 9);
      for (const c of lineV) for (const ln of c) figure(P, ln, gap);
      ctx.stroke();
    }
    if (layers.labels && vis > 0) {
      const maxRank = fovNow <= 60 ? 3 : 2;
      LABELS.forEach((l, i) => {
        if (l[3] > maxRank || labelV[i][2] < 0.05) return;
        const p = P.p(labelV[i]);
        if (p) labels.push({ text: l[0].toUpperCase(), x: p[0], y: p[1], gap: 0, centre: true, pri: 10 - l[3], font: `500 10px ${FONT}`, spacing: '2.5px', fill: isRed ? `rgba(230,70,55,${0.6 * vis})` : `rgba(170,188,240,${0.55 * vis})` });
      });
    }

    // stars: crisp core plus an additive glow for the brighter ones
    const nameLimit = fovNow <= 40 ? 3.5 : fovNow <= 75 ? 2.6 : 1.8;
    for (let i = 0; i < STARS.length; i++) {
      const alt = starAlt[i];
      if (alt < -0.5 && layers.ground) continue;
      const [, , mag, bv, name] = STARS[i];
      const m = mag + (alt > 0 ? extinction(alt) : 0);
      if (m > lm) continue;
      const p = P.p(starV[i]);
      if (!p || p[0] < -30 || p[1] < -30 || p[0] > W + 30 || p[1] > H + 30) continue;
      const r = clamp((2.7 - 0.42 * mag) * zoom, 0.55, 5) * (camera ? 1.25 : 1);
      const col = starColour(bv, isRed);
      const a = clamp((lm - m) / 1.5 + 0.3, 0.3, 1);
      if (mag < 3) {
        const s = r * (5 + (3 - mag) * 1.6);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * clamp((3 - mag) / 3.5, 0.15, 0.9);
        ctx.drawImage(glowSprite(col), p[0] - s, p[1] - s, s * 2, s * 2);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = a;
      ctx.fillStyle = mag < 1.5 && !isRed ? '#ffffff' : col;
      ctx.beginPath();
      ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (layers.labels && name && mag <= nameLimit) {
        labels.push({ text: name, x: p[0], y: p[1], gap: r + 5, pri: 50 - mag * 5, font: `500 ${mag < 1 ? 12.5 : 11.5}px ${FONT}`, fill: isRed ? '#ff6a55' : `rgba(228,234,252,${mag < 1 ? 0.92 : 0.75})` });
      }
      if (mag < 4.2) hits.push({ x: p[0], y: p[1], o: () => starObj(i), pri: mag < 2 ? 1 : 0 });
    }

    // deep-sky targets: a fine ring with four ticks
    if (layers.targets) {
      ctx.strokeStyle = isRed ? 'rgba(255,80,60,0.8)' : 'rgba(169,189,255,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      TARGETS.forEach((t, k) => {
        if (layers.ground && targetV[k][2] < -0.01) return;
        const p = P.p(targetV[k]);
        if (!p) return;
        ctx.moveTo(p[0] + 5.5, p[1]);
        ctx.arc(p[0], p[1], 5.5, 0, Math.PI * 2);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(p[0] + dx * 7.5, p[1] + dy * 7.5); ctx.lineTo(p[0] + dx * 10, p[1] + dy * 10); }
        labels.push({ text: t.catalog.length < 9 ? t.catalog : t.name.split(' ')[0], x: p[0], y: p[1], gap: 13, pri: 40, font: `600 11px ${FONT}`, fill: accent });
        hits.push({ x: p[0], y: p[1], o: () => targetObj(k), pri: 2 });
      });
      ctx.stroke();
    }

    // planets, Moon, Sun
    bodyPos.forEach((b, j) => {
      if (layers.ground && b.alt < -0.5) return;
      const p = P.p(b.v);
      if (!p) return;
      const { kind, name } = BODY_LIST[j];
      if (kind === 'moon') {
        const toward = P.p(norm(lerp3(b.v, sunV, 0.02)));
        const ang = toward ? Math.atan2(toward[1] - p[1], toward[0] - p[0]) : 0;
        const rad = Math.max(8, 0.26 * P.pxPerDeg);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.25 + 0.35 * moonLit;
        ctx.drawImage(glowSprite(isRed ? '#ff5040' : '#dfe6ff'), p[0] - rad * 6, p[1] - rad * 6, rad * 12, rad * 12);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        drawMoon(ctx, p[0], p[1], rad, moonLit, ang, isRed);
        labels.push({ text: `Moon · ${Math.round(moonLit * 100)}%`, x: p[0], y: p[1], gap: rad + 7, pri: 95, font: `600 12.5px ${FONT}`, fill: isRed ? '#ff6a55' : '#eef1fb' });
      } else if (kind === 'sun') {
        const rad = Math.max(9, 0.27 * P.pxPerDeg);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(glowSprite(isRed ? '#ff4a30' : '#ffd88a'), p[0] - rad * 7, p[1] - rad * 7, rad * 14, rad * 14);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = isRed ? '#ff4a30' : '#fff1c4';
        ctx.beginPath();
        ctx.arc(p[0], p[1], rad, 0, Math.PI * 2);
        ctx.fill();
        labels.push({ text: 'Sun', x: p[0], y: p[1], gap: rad + 7, pri: 96, font: `600 12.5px ${FONT}`, fill: isRed ? '#ff6a55' : '#ffe6a8' });
      } else {
        if (b.mag > lm + 1.5 && !camera) return;
        const col = isRed ? '#ff6a50' : PLANET_COL[name];
        const r = clamp((3.4 - 0.35 * b.mag) * zoom, 2.4, 6);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.8;
        ctx.drawImage(glowSprite(col), p[0] - r * 7, p[1] - r * 7, r * 14, r * 14);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
        ctx.fill();
        labels.push({ text: name, x: p[0], y: p[1], gap: r + 7, pri: 90, font: `600 12.5px ${FONT}`, fill: col });
      }
      hits.push({ x: p[0], y: p[1], o: () => bodyObj(j), pri: 3 });
    });

    // selection: a ring that closes in when chosen, then breathes slowly
    if (selected && selected.key !== finding?.key) {
      const p = P.p(vecOf(selected));
      if (p) {
        const t = clamp((now - selT0) / 350, 0, 1);
        const e = 1 - Math.pow(1 - t, 3);
        const rad = 34 - 16 * e + Math.sin(now / 600) * 1.2;
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.35 + 0.6 * e;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let q = 0; q < 4; q++) ctx.arc(p[0], p[1], rad, q * (Math.PI / 2) + 0.25, q * (Math.PI / 2) + Math.PI / 2 - 0.25);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // centre reticle when pointing the phone or guiding
    if (sensors || finding) {
      ctx.strokeStyle = isRed ? 'rgba(255,80,60,0.75)' : 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 22, 0, Math.PI * 2);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(W / 2 + dx * 28, H / 2 + dy * 28); ctx.lineTo(W / 2 + dx * 38, H / 2 + dy * 38); }
      ctx.stroke();
    }

    placeLabels(isRed);
    drawGuide(P, accent, isRed);
    updateReadout();
  }

  /* ---------- find & guide */
  function drawGuide(P: Proj, accent: string, isRed: boolean) {
    if (!finding) { guide.hidden = true; return; }
    const v = vecOf(finding);
    const h = altAzOf(v);
    const c = centre();
    const off = Math.acos(clamp(dot(v, F), -1, 1)) * R2D;
    const p = P.p(v);
    const onScreen = p && p[0] > 30 && p[0] < W - 30 && p[1] > 30 && p[1] < H - 30;
    const ok = off < 1.5;
    guide.hidden = false;
    guide.classList.toggle('on-target', ok);
    if (h.alt < -0.5) {
      setGuide(`<strong>${finding.name}</strong> is below the horizon (${h.alt.toFixed(0)}°). ${riseSetText(finding)}`);
    } else if (ok) {
      setGuide(`<strong>${finding.name}</strong>: on target`);
    } else {
      const dAz = wrap180(h.az - c.az), dAlt = h.alt - c.alt;
      const parts = [];
      if (Math.abs(dAz) >= 1) parts.push(`turn ${Math.abs(dAz).toFixed(0)}° ${dAz > 0 ? 'right' : 'left'}`);
      if (Math.abs(dAlt) >= 1) parts.push(`${dAlt > 0 ? 'raise' : 'lower'} ${Math.abs(dAlt).toFixed(0)}°`);
      setGuide(`<strong>${finding.name}</strong>: ${parts.join(', ') || 'almost there'}`);
    }
    if (onScreen) {
      ctx.strokeStyle = ok ? (isRed ? '#ff7a60' : '#6ee7b7') : accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p![0], p![1], ok ? 26 : 20, 0, Math.PI * 2);
      ctx.stroke();
      if (!ok) { // line from the centre of the screen to the target
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.moveTo(W / 2, H / 2);
        ctx.lineTo(p![0], p![1]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (h.alt >= -0.5) {
      // arrow at the edge of the screen pointing the way
      const ang = Math.atan2(-dot(v, U), dot(v, R));
      const rx = W / 2 - 46, ry = H / 2 - 70;
      const ex = W / 2 + Math.cos(ang) * rx, ey = H / 2 + Math.sin(ang) * ry;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ang);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-10, -12);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-10, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /* ---------- details */
  const rsCache = new Map<string, string>();
  function riseSetText(o: SkyObj): string {
    const ck = `${o.key}@${Math.floor(date.getTime() / 300_000)}`; // reuse for 5 minutes
    if (!rsCache.has(ck)) { if (rsCache.size > 200) rsCache.clear(); rsCache.set(ck, riseSetCalc(o)); }
    return rsCache.get(ck)!;
  }
  function riseSetCalc(o: SkyObj): string {
    const observer = new Astronomy.Observer(loc.lat, loc.lon, 0);
    const up = altAzOf(vecOf(o)).alt > 0;
    let t: Date | null = null;
    if (o.body) {
      const r = Astronomy.SearchRiseSet(o.body, observer, up ? -1 : +1, date, 2);
      t = r ? r.date : null;
    } else {
      // fixed object: step forward in 4-minute increments over the next 24 h
      let prev = up;
      for (let m = 4; m <= 1440; m += 4) {
        const d = new Date(date.getTime() + m * 60_000);
        const a = horizonFrame(d, loc.lat, loc.lon).fromRaDec(o.ra!, o.dec!).alt > 0;
        if (a !== prev) { t = d; break; }
        prev = a;
      }
      if (!t) return up ? 'Circumpolar: never sets from here.' : 'Never rises from this latitude.';
    }
    if (!t) return '';
    const sameDay = t.toDateString() === date.toDateString();
    return `${up ? 'Sets' : 'Rises'} at ${hhmm(t)}${sameDay ? '' : ' tomorrow'}.`;
  }

  function showInfo(o: SkyObj, open = true) {
    if (selected?.key !== o.key) selT0 = performance.now();
    selected = o;
    const h = altAzOf(vecOf(o));
    const rows: [string, string][] = [];
    rows.push(['Altitude', `${h.alt.toFixed(1)}°${h.alt < 0 ? ' (below the horizon)' : ''}`]);
    rows.push(['Azimuth', `${h.az.toFixed(1)}° (${compass(h.az)})`]);
    if (o.body) {
      const t = Astronomy.MakeTime(date);
      const ill = Astronomy.Illumination(o.body, t);
      const eq = Astronomy.Equator(o.body, t, new Astronomy.Observer(loc.lat, loc.lon, 0), true, true);
      rows.unshift(['Magnitude', ill.mag.toFixed(1)]);
      if (o.kind === 'moon') rows.push(['Illuminated', `${Math.round(ill.phase_fraction * 100)}%`], ['Distance', `${Math.round(eq.dist * 149_597_870.7).toLocaleString()} km`]);
      else if (o.kind === 'planet') rows.push(['Distance', `${eq.dist.toFixed(2)} AU`], ['Illuminated', `${Math.round(ill.phase_fraction * 100)}%`]);
      else rows.push(['Distance', `${eq.dist.toFixed(4)} AU`]);
    } else if (o.mag != null) rows.unshift(['Magnitude', o.mag.toFixed(2)]);
    if (o.extra) rows.push(['Size · kit', o.extra]);
    const rs = riseSetText(o);
    info.innerHTML = `
      <button class="sv-x" type="button" data-act="close-info" aria-label="Close">×</button>
      <p class="sv-kicker">${o.sub}</p>
      <h2>${o.name}</h2>
      ${o.kind === 'sun' ? '<p class="sv-warn">Never look at the Sun through binoculars or a telescope without a certified solar filter.</p>' : ''}
      <dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      ${rs ? `<p class="sv-rs">${rs}</p>` : ''}
      <div class="sv-info-actions">
        <button class="btn" type="button" data-act="find-this">${finding?.key === o.key ? 'Stop guiding' : 'Find it'}</button>
        ${sensors ? '<button class="btn btn-ghost" type="button" data-act="align-this" title="Centre this object in the crosshair first">Align on it</button>' : ''}
        ${o.targetId ? `<a class="btn btn-ghost" href="/atlas/#t-${o.targetId}">How to find it</a>` : ''}
      </div>`;
    if (open) info.hidden = false;
    draw();
  }

  function startFinding(o: SkyObj) {
    finding = o;
    selected = o;
    if (!sensors) {
      // look-around mode: swing the view onto it
      const h = altAzOf(vecOf(o));
      inertia = null;
      anim = { from: { alt: view.alt, az: view.az }, to: { alt: clamp(h.alt, -20, 89), az: h.az }, t0: performance.now() };
      if (fovTarget > 90) fovTarget = 70;
      loop();
    }
    info.hidden = true;
    draw();
  }

  /* ---------- sensors */
  let headingOffset: number | null = null;
  let gotEvent: (() => void) | null = null;

  function onOrient(e: DeviceOrientationEvent) {
    if (e.alpha == null || e.beta == null || e.gamma == null) return;
    gotEvent?.();
    let alpha = e.alpha;
    const a = alpha * D2R, b = e.beta * D2R, g = e.gamma * D2R;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    // Device axes in the Earth frame (x east, y north, z up) for R = Rz(α)·Rx(β)·Ry(γ)
    let X: V3 = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg];
    let Y: V3 = [-sa * cb, ca * cb, sb];
    const Z: V3 = [ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg];
    let fwd: V3 = [-Z[0], -Z[1], -Z[2]]; // the rear camera looks out of the back of the phone

    // iOS: alpha is relative to where the page started; webkitCompassHeading gives magnetic heading
    const heading = (e as unknown as { webkitCompassHeading?: number }).webkitCompassHeading;
    if (typeof heading === 'number' && !Number.isNaN(heading)) {
      const ref = Math.abs(fwd[2]) < 0.8 ? fwd : Y; // upright: where the camera looks; flat: where the top points
      const rel = Math.atan2(ref[0], ref[1]) * R2D;
      const off = wrap180(rel - heading);
      headingOffset = headingOffset == null ? off : headingOffset + wrap180(off - headingOffset) * 0.05;
      X = rotZ(X, -headingOffset); Y = rotZ(Y, -headingOffset); fwd = rotZ(fwd, -headingOffset);
      relativeCompass = false;
    } else {
      relativeCompass = e.type === 'deviceorientation' && !e.absolute;
    }

    // screen rotation (landscape)
    const ang = (screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) * D2R;
    const up: V3 = [Y[0] * Math.cos(ang) + X[0] * Math.sin(ang), Y[1] * Math.cos(ang) + X[1] * Math.sin(ang), Y[2] * Math.cos(ang) + X[2] * Math.sin(ang)];
    sensF = rotZ(fwd, alignOffset);
    sensU = rotZ(up, alignOffset);
  }

  async function startSensors() {
    const DOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
    if (!DOE) throw new Error('This browser does not report device orientation.');
    if (typeof DOE.requestPermission === 'function') {
      const res = await DOE.requestPermission();
      if (res !== 'granted') throw new Error('Motion and orientation access was declined.');
    }
    const evt = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    addEventListener(evt, onOrient as EventListener, true);
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => { removeEventListener(evt, onOrient as EventListener, true); reject(new Error('No orientation sensor was found. Point mode needs a phone or tablet.')); }, 2000);
      gotEvent = () => { clearTimeout(t); gotEvent = null; resolve(); };
    });
    sensors = true;
    btnPoint.setAttribute('aria-pressed', 'true');
    root.classList.add('is-sensing');
    if (relativeCompass) toast('This browser gives no compass bearing. Centre a known object and tap “Align on it”.', 7000);
    else toast('Hold the phone up to the sky. If the chart is offset, centre a known star and tap “Align on it”.', 6000);
    loop();
  }
  function stopSensors() {
    removeEventListener('deviceorientationabsolute', onOrient as EventListener, true);
    removeEventListener('deviceorientation', onOrient as EventListener, true);
    sensors = false;
    sensF = sensU = null;
    btnPoint.setAttribute('aria-pressed', 'false');
    root.classList.remove('is-sensing');
    const c = centre();
    view.az = c.az; view.alt = clamp(c.alt, -30, 89.5);
    setManualBasis();
    if (camera) stopCamera();
    draw();
  }

  /* ---------- camera */
  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('The camera is not available in this browser (it needs HTTPS).');
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }).catch(() => {
      throw new Error('Camera access was declined or no camera was found.');
    });
    video.srcObject = stream;
    video.hidden = false;
    video.play().catch(() => {});
    // the lens-matched projection needs the real frame size, which arrives with the metadata
    video.addEventListener('loadedmetadata', () => draw(), { once: true });
    camera = true;
    btnCam.setAttribute('aria-pressed', 'true');
    root.classList.add('is-camera');
    if (!sensors) await startSensors().catch((e) => { stopCamera(); throw e; });
    toast('Pinch to match the overlay to your camera if the stars look too spread out or too close together.', 6000);
    draw();
  }
  function stopCamera() {
    (video.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
    video.hidden = true;
    camera = false;
    btnCam.setAttribute('aria-pressed', 'false');
    root.classList.remove('is-camera');
    draw();
  }

  /* ---------- loop */
  /* One animation loop does everything: draw() only asks for a frame, so any number of changes in
     the same frame cost a single render. It keeps running while something is moving. */
  let raf = 0;
  let inTick = false;
  function draw() { if (!inTick && !raf) raf = requestAnimationFrame(tick); }
  function loop() { draw(); }
  function tick(now: number) {
    raf = 0;
    inTick = true;
    const dt = lastTick ? Math.min(now - lastTick, 100) : 16;
    lastTick = now;
    let keep = false;
    if (sensors && sensF && sensU) {
      // frame-rate independent smoothing of the sensor reading
      const k = 1 - Math.pow(0.75, dt / 16.7);
      F = norm(lerp3(F, sensF, k));
      const u0 = norm(lerp3(U, sensU, k));
      R = norm(cross(F, u0));
      U = cross(R, F);
      keep = true;
    } else if (anim) {
      const t = clamp((now - anim.t0) / 900, 0, 1);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // ease in-out
      view.az = anim.from.az + wrap180(anim.to.az - anim.from.az) * e;
      view.alt = anim.from.alt + (anim.to.alt - anim.from.alt) * e;
      setManualBasis();
      if (t < 1) keep = true; else anim = null;
    } else if (inertia) {
      view.az = (view.az + inertia.az * dt + 360) % 360;
      view.alt = clamp(view.alt + inertia.alt * dt, -30, 89.5);
      const decay = Math.pow(0.9, dt / 16.7);
      inertia.az *= decay; inertia.alt *= decay;
      if (Math.hypot(inertia.az, inertia.alt) < 0.0005) inertia = null;
      setManualBasis();
      keep = true;
    }
    if (!camera && Math.abs(view.fov - fovTarget) > 0.05) {
      view.fov += (fovTarget - view.fov) * (1 - Math.pow(0.8, dt / 16.7));
      keep = true;
    } else if (!camera) view.fov = fovTarget;
    if (selected && now - selT0 < 400) keep = true;
    if (playing) {
      timeOffset += (SPEEDS[speedIdx].m * dt) / 1000;
      compute();
      keep = true;
    }
    render();
    inTick = false;
    if (keep) raf = requestAnimationFrame(tick);
  }

  const btnPlay = $<HTMLButtonElement>('[data-act="play"]');
  const btnSpeed = $<HTMLButtonElement>('[data-act="speed"]');
  btnSpeed.textContent = SPEEDS[speedIdx].label;
  function setPlaying(on: boolean) {
    playing = on;
    btnPlay.setAttribute('aria-pressed', String(on));
    btnPlay.setAttribute('aria-label', on ? 'Pause' : 'Play: run time forward');
    btnPlay.title = on ? 'Pause' : 'Play';
    root.classList.toggle('is-playing', on);
    if (on) loop();
  }

  /* ---------- readout & toast */
  const needle = root.querySelector<SVGElement>('#sv-needle');
  function updateReadout() {
    const c = centre();
    const zenith = c.alt > 87;
    setText('#sv-dir', zenith ? 'Zenith' : `${compass(c.az)} · ${c.az.toFixed(0)}°`);
    setText('#sv-alt', zenith ? 'straight up' : Math.round(c.alt) === 0 ? 'on the horizon' : c.alt > 0 ? `${c.alt.toFixed(0)}° above the horizon` : `${(-c.alt).toFixed(0)}° below the horizon`);
    setText('#sv-fov', `${(camera ? camFov : view.fov).toFixed(0)}° field`);
    if (needle) needle.style.transform = `rotate(${-c.az}deg)`; // the dial turns so its N points north
  }
  let toastT = 0;
  function toast(msg: string, ms = 4000) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastT);
    toastT = window.setTimeout(() => (toastEl.hidden = true), ms);
  }

  /* ---------- input: drag, pinch, wheel, keys, taps */
  const pointers = new Map<number, { x: number; y: number }>();
  let down: { x: number; y: number; t: number; moved: boolean } | null = null;
  let pinch0 = 0, fov0 = 0;

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
      fov0 = camera ? camFov : view.fov;
      if (down) down.moved = true;
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) down.moved = true;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch0) setFov((fov0 * pinch0) / d);
      return;
    }
    if (sensors || !down?.moved) return;
    anim = null;
    inertia = null;
    const degPerPx = (view.fov / Math.min(W, H)) * 1.1;
    const dAz = -dx * degPerPx, dAlt = dy * degPerPx;
    view.az = (view.az + dAz + 360) % 360;
    view.alt = clamp(view.alt + dAlt, -30, 89.5);
    // track velocity (deg/ms), smoothed, so a flick keeps the sky gliding after release
    const t = performance.now();
    const dt = Math.max(1, t - lastMove);
    vel = { az: vel.az * 0.6 + (dAz / dt) * 0.4, alt: vel.alt * 0.6 + (dAlt / dt) * 0.4 };
    lastMove = t;
    setManualBasis();
    draw();
  });
  let vel = { az: 0, alt: 0 }, lastMove = 0;
  const end = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch0 = 0;
    if (down && !down.moved && pointers.size === 0 && performance.now() - down.t < 500) tap(e);
    else if (down?.moved && pointers.size === 0 && !sensors && performance.now() - lastMove < 60 && Math.hypot(vel.az, vel.alt) > 0.01) {
      inertia = { ...vel };
      draw();
    }
    if (pointers.size === 0) { down = null; vel = { az: 0, alt: 0 }; }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); down = null; });

  /** smooth = ease towards it (wheel, keys); otherwise jump (pinch follows the fingers exactly) */
  function setFov(f: number, smooth = false) {
    if (camera) { camFov = clamp(f, 35, 100); store.set('sv-camfov', camFov); }
    else { fovTarget = clamp(f, 12, 170); if (!smooth) view.fov = fovTarget; }
    draw();
  }
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); setFov((camera ? camFov : fovTarget) * Math.exp(e.deltaY * 0.0015), true); }, { passive: false });

  root.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).closest('input')) return;
    const step = view.fov / 12;
    const k = e.key;
    if (k === 'ArrowLeft') view.az = (view.az - step + 360) % 360;
    else if (k === 'ArrowRight') view.az = (view.az + step) % 360;
    else if (k === 'ArrowUp') view.alt = clamp(view.alt + step, -30, 89.5);
    else if (k === 'ArrowDown') view.alt = clamp(view.alt - step, -30, 89.5);
    else if (k === '+' || k === '=') return setFov(fovTarget / 1.25, true);
    else if (k === '-') return setFov(fovTarget * 1.25, true);
    else return;
    e.preventDefault();
    if (!sensors) { setManualBasis(); draw(); }
  });

  function tap(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let best: Hit | null = null, bestScore = 30;
    for (const h of hits) {
      const d = Math.hypot(h.x - x, h.y - y) - h.pri * 4;
      if (d < bestScore) { bestScore = d; best = h; }
    }
    if (best) showInfo(best.o());
    else { info.hidden = true; selected = null; draw(); }
  }

  /* ---------- buttons and panels */
  root.addEventListener('click', async (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    try {
      if (act === 'point') sensors ? stopSensors() : await startSensors();
      else if (act === 'camera') camera ? stopCamera() : await startCamera();
      else if (act === 'find') { layersPanel.hidden = true; findPanel.hidden = !findPanel.hidden; if (!findPanel.hidden) { renderFind(); findInput.focus(); } }
      else if (act === 'layers') { findPanel.hidden = true; layersPanel.hidden = !layersPanel.hidden; }
      else if (act === 'fullscreen') document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.().catch(() => toast('Full screen is not available here.'));
      else if (act === 'close-info') { info.hidden = true; selected = null; draw(); }
      else if (act === 'find-this' && selected) {
        if (finding?.key === selected.key) { finding = null; showInfo(selected); } else startFinding(selected);
      }
      else if (act === 'stop-find') { finding = null; draw(); }
      else if (act === 'align-this' && selected) {
        const target = altAzOf(vecOf(selected));
        const delta = wrap180(target.az - centre().az);
        const missed = Math.acos(clamp(dot(vecOf(selected), F), -1, 1)) * R2D;
        if (missed > 25) return toast(`Point the crosshair at ${selected.name} first (it is ${missed.toFixed(0)}° away on the chart).`);
        alignOffset = wrap180(alignOffset + delta);
        store.set('sv-align', alignOffset);
        toast(`Aligned on ${selected.name}: compass corrected by ${delta >= 0 ? '+' : ''}${delta.toFixed(1)}°.`);
        info.hidden = true;
      } else if (act === 'reset-align') { alignOffset = 0; store.set('sv-align', 0); toast('Compass alignment reset.'); }
      else if (act === 'time') {
        const d = Number(el.dataset.min);
        if (d === 0) setPlaying(false);
        timeOffset = d === 0 ? 0 : timeOffset + d;
        compute();
      }
      else if (act === 'play') setPlaying(!playing);
      else if (act === 'speed') {
        speedIdx = (speedIdx + 1) % SPEEDS.length;
        store.set('sv-speed', speedIdx);
        el.textContent = SPEEDS[speedIdx].label;
      }
      else if (act === 'zoom-in') setFov((camera ? camFov : fovTarget) / 1.4, true);
      else if (act === 'zoom-out') setFov((camera ? camFov : fovTarget) * 1.4, true);
      else if (act === 'pick') { const o = SEARCH.find((s) => s.key === el.dataset.key); if (o) { findPanel.hidden = true; showInfo(o); startFinding(o); } }
    } catch (err) {
      toast((err as Error).message, 6000);
    }
  });

  layersPanel.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach((cb) => {
    const k = cb.name as keyof typeof layers;
    cb.checked = layers[k];
    cb.addEventListener('change', () => { layers[k] = cb.checked; store.set('sv-layers', layers); draw(); });
  });

  function renderFind() {
    const q = findInput.value.trim().toLowerCase();
    const list = SEARCH.filter((o) => !q || `${o.name} ${o.sub}`.toLowerCase().includes(q))
      .map((o) => ({ o, h: altAzOf(vecOf(o)) }))
      .sort((a, b) => Number(b.h.alt > 0) - Number(a.h.alt > 0) || (a.o.kind === 'star' ? 1 : 0) - (b.o.kind === 'star' ? 1 : 0) || b.h.alt - a.h.alt)
      .slice(0, 40);
    findList.innerHTML = list.length
      ? list.map(({ o, h }) => `<li><button type="button" data-act="pick" data-key="${o.key}"><span><strong>${o.name}</strong><small>${o.sub}</small></span><em class="${h.alt > 0 ? 'up' : ''}">${h.alt > 0 ? `${h.alt.toFixed(0)}° ${compass(h.az)}` : 'below horizon'}</em></button></li>`).join('')
      : '<li class="sv-empty">Nothing matches.</li>';
  }
  findInput.addEventListener('input', renderFind);

  /* ---------- start */
  $('#sv-where').textContent = `${coordText(loc.lat, loc.lon, loc.source === 'device' ? 4 : 2)}${loc.source === 'guess' ? ` (approx., ${loc.name})` : ''}`;
  if (loc.source === 'guess') toast('Using an approximate position. Set your exact location in the Sky Atlas for an accurate sky.', 6000);
  setManualBasis();
  new ResizeObserver(resize).observe(canvas);
  new MutationObserver(() => draw()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  compute();
  setInterval(() => { if (!document.hidden) compute(); }, 10_000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && camera) stopCamera(); });

  // start looking at the most interesting part of tonight's sky: towards the brightest planet up, else south
  const upPlanet = bodyPos.map((b, j) => ({ b, j })).filter(({ b, j }) => j >= 2 && b.alt > 10).sort((a, b) => a.b.mag - b.b.mag)[0];
  if (upPlanet) { view.az = upPlanet.b.az; view.alt = clamp(upPlanet.b.alt, 20, 60); }
  else { view.az = loc.lat >= 0 ? 180 : 0; view.alt = 35; }
  setManualBasis();
  draw();
  // labels use the site font: redraw once it has loaded, and forget widths measured with the fallback
  document.fonts?.ready.then(() => { widths.clear(); draw(); });
  root.classList.add('is-ready');
}
