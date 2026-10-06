/**
 * Moon phase from astronomy-engine, the same model the sky bar, the Tonight verdict and Sky View
 * use, so every Moon figure on the site agrees.
 */
import { MoonPhase, Illumination, Body } from 'astronomy-engine';

export const SYNODIC_MONTH = 29.530588853;

/** Returns phase (0 = new, 0.5 = full, 1 = new again), fraction illuminated, and the Sun–Moon angle. */
function moonPhaseAt(date: Date) {
  const angle = MoonPhase(date); // Moon's ecliptic longitude minus the Sun's: 0 new, 90 first quarter, 180 full, 270 last quarter
  const illumination = Illumination(Body.Moon, date).phase_fraction;
  return { phase: angle / 360, illumination, angle };
}

export interface MoonInfo {
  /** Days since the last new moon (0 to ~29.53) */
  age: number;
  /** 0 = new, 0.5 = full, 1 = new again */
  phase: number;
  /** Fraction of the disc illuminated (0 to 1) */
  illumination: number;
  name: string;
  emoji: string;
  /** Rough imaging advice for deep-sky work */
  advice: string;
}

export function getMoonInfo(date: Date = new Date()): MoonInfo {
  const { phase, illumination, angle } = moonPhaseAt(date);
  const age = phase * SYNODIC_MONTH;

  // The four principal phases are instants; name them only within ±7.5° (about ±14 hours) of the
  // exact moment, so "Last Quarter" really means about half lit.
  const phases = [
    { max: 7.5, name: 'New Moon', emoji: '🌑' },
    { max: 82.5, name: 'Waxing Crescent', emoji: '🌒' },
    { max: 97.5, name: 'First Quarter', emoji: '🌓' },
    { max: 172.5, name: 'Waxing Gibbous', emoji: '🌔' },
    { max: 187.5, name: 'Full Moon', emoji: '🌕' },
    { max: 262.5, name: 'Waning Gibbous', emoji: '🌖' },
    { max: 277.5, name: 'Last Quarter', emoji: '🌗' },
    { max: 352.5, name: 'Waning Crescent', emoji: '🌘' },
    { max: 361, name: 'New Moon', emoji: '🌑' },
  ];
  const { name, emoji } = phases.find((p) => angle < p.max)!;

  let advice: string;
  if (illumination < 0.15) advice = 'Excellent: dark skies for galaxies and faint nebulae.';
  else if (illumination < 0.45) advice = 'Good: deep-sky imaging works, especially when the Moon is low.';
  else if (illumination < 0.8) advice = 'Fair: try narrowband filters, clusters, or planets.';
  else advice = 'Bright Moon: great night for lunar, planetary or narrowband imaging.';

  return { age, phase, illumination, name, emoji, advice };
}

let moonSvgId = 0;
/**
 * Draws the Moon's phase as an SVG string: a dark disc plus the sunlit part, bounded by the
 * terminator (an ellipse whose width follows cos(phase)). With `texture`, the real lunar
 * photo is clipped into the lit part, and a faint "earthshine" shows on the dark side.
 */
export function moonSvg(phase: number, { size = 80, texture = false } = {}): string {
  const r = 46;
  const k = Math.cos(2 * Math.PI * phase);
  const rx = (r * Math.abs(k)).toFixed(2);
  const waxing = phase < 0.5;
  const outerSweep = waxing ? 1 : 0;
  const innerSweep = waxing ? (k > 0 ? 0 : 1) : k > 0 ? 1 : 0;
  const lit = `M0 ${-r} A${r} ${r} 0 0 ${outerSweep} 0 ${r} A${rx} ${r} 0 0 ${innerSweep} 0 ${-r}Z`;
  const id = `mn${++moonSvgId}${Math.random().toString(36).slice(2, 7)}`;
  // moon.jpg: disc centre (0.5, 0.506) of the frame, radius 0.437 of its height; aspect 1.0526
  const H = r / 0.437;
  const W = H * 1.0526;
  const img = (op: number, clip?: string) =>
    `<image href="/images/space/moon.jpg" x="${(-0.5 * W).toFixed(2)}" y="${(-0.506 * H).toFixed(2)}" width="${W.toFixed(2)}" height="${H.toFixed(2)}" opacity="${op}"${clip ? ` clip-path="url(#${clip})"` : ''} preserveAspectRatio="none"/>`;
  const glow = `<radialGradient id="${id}g" cx="35%" cy="35%" r="75%"><stop offset="0" stop-color="#f4f1ea"/><stop offset="1" stop-color="#a8a49c"/></radialGradient>`;
  return `<svg class="moon-svg" width="${size}" height="${size}" viewBox="-50 -50 100 100" role="img" aria-hidden="true">
<defs><clipPath id="${id}c"><path d="${lit}"/></clipPath>${glow}</defs>
<circle r="${r}" fill="#0d1124"/>
${texture ? img(0.1) : ''}
${texture ? img(1, `${id}c`) : `<path d="${lit}" fill="url(#${id}g)"/>`}
<circle r="${r}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="0.8"/>
</svg>`;
}
