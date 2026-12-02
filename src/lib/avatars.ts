/**
 * Customisable pixel avatars for observer profiles. A base character (16 × 16) uses placeholder
 * letters that the chosen colours fill in:
 *   A = main colour, B = second colour, E = eyes / visor shine (per character)
 * plus fixed palette letters (w white, y yellow, k ink…). An accessory sprite is drawn on top.
 */
import { spriteSvg } from './pixel';

export const BASES = {
  astronaut: {
    label: 'Astronaut',
    eyes: '#ffffff',
    sprite: [
      '................',
      '.....AAAAAA.....',
      '....AAAAAAAA....',
      '...AABBBBBBAA...',
      '...ABBEBBBBBA...',
      '...ABEBBBBBBA...',
      '...ABBBBBBBBA...',
      '...AABBBBBBAA...',
      '....AAAAAAAA....',
      '...kAAAAAAAAk...',
      '..kAAAwAAwAAAk..',
      '..kAAAAAAAAAAk..',
      '..kAAAAyyAAAAk..',
      '..kAAAAAAAAAAk..',
      '...kkkkkkkkkk...',
      '................',
    ],
  },
  alien: {
    label: 'Alien',
    eyes: '#ffffff',
    sprite: [
      '................',
      '....AAAAAAAA....',
      '...AAAAAAAAAA...',
      '..AAAAAAAAAAAA..',
      '..ABBBAAAABBBA..',
      '..ABEBAAAABEBA..',
      '..ABBBAAAABBBA..',
      '...AAAAAAAAAA...',
      '....AAAkkAAA....',
      '.....AAAAAA.....',
      '......AAAA......',
      '....BBBBBBBB....',
      '...BBBBBBBBBB...',
      '...BBBBBBBBBB...',
      '................',
      '................',
    ],
  },
  robot: {
    label: 'Robot',
    eyes: '#7fe3d9',
    sprite: [
      '................',
      '...AAAAAAAAAA...',
      '...ABBBBBBBBA...',
      '...ABEEBBEEBA...',
      '...ABEEBBEEBA...',
      '...ABBBBBBBBA...',
      '...ABBkkkkBBA...',
      '...AAAAAAAAAA...',
      '.....kkkkkk.....',
      '..AAAAAAAAAAAA..',
      '..ABBBBAABBBBA..',
      '..ABEBBAABBEBA..',
      '..ABBBBAABBBBA..',
      '..AAAAAAAAAAAA..',
      '................',
      '................',
    ],
  },
  owl: {
    label: 'Owl',
    eyes: '#2a2342',
    sprite: [
      '................',
      '..A..........A..',
      '..AA........AA..',
      '..AAAAAAAAAAAA..',
      '..ABBBAAAABBBA..',
      '.ABwwwBAABwwwBA.',
      '.ABwEwBAABwEwBA.',
      '.ABwwwByyBwwwBA.',
      '..ABBBAyyABBBA..',
      '..AAAABBBBAAAA..',
      '..AAABBBBBBAAA..',
      '..AAABBBBBBAAA..',
      '...AAABBBBAAA...',
      '....AAAAAAAA....',
      '....y..y.y..y...',
      '................',
    ],
  },
  cat: {
    label: 'Space cat',
    eyes: '#ffd166',
    sprite: [
      '................',
      '..AA........AA..',
      '..ABA......ABA..',
      '..ABBAAAAAABBA..',
      '..AAAAAAAAAAAA..',
      '.AAAAAAAAAAAAAA.',
      '.AAAkEAAAAkEAAA.',
      '.AAAAAAAAAAAAAA.',
      '.AAAAAAppAAAAAA.',
      '..AAAAkAAkAAAA..',
      '...AAAAAAAAAA...',
      '....BBBBBBBB....',
      '...BBBBBBBBBB...',
      '...BBBBBBBBBBAA.',
      '...BBBBBBBBBB.A.',
      '................',
    ],
  },
  fox: {
    label: 'Fox',
    eyes: '#2a2342',
    sprite: [
      '................',
      '.AA..........AA.',
      '.AAA........AAA.',
      '.ABAA......AABA.',
      '.ABAAAAAAAAAABA.',
      '.AAAAAAAAAAAAAA.',
      '.AAAEAAAAAAEAAA.',
      '.wwAAAAAAAAAAww.',
      '..wwwAAAAAAwww..',
      '...wwwwkkwwww...',
      '....wwwwwwww....',
      '.....BBBBBB.....',
      '....BBBBBBBB....',
      '....BBBBBBBBAAA.',
      '....BB....BBAww.',
      '................',
    ],
  },
  frog: {
    label: 'Frog',
    eyes: '#2a2342',
    sprite: [
      '................',
      '................',
      '...AAA....AAA...',
      '..AwwwA..AwwwA..',
      '..AwEwAAAAwEwA..',
      '..AAAAAAAAAAAA..',
      '.AAAAAAAAAAAAAA.',
      '.ApAAAAAAAAAApA.',
      '.AAkkkkkkkkkkAA.',
      '..AAAAAAAAAAAA..',
      '...ABBBBBBBBA...',
      '..AABBBBBBBBAA..',
      '..AABBBBBBBBAA..',
      '.AAA.AAAAAA.AAA.',
      '................',
      '................',
    ],
  },
  octopus: {
    label: 'Octopus',
    eyes: '#2a2342',
    sprite: [
      '................',
      '.....AAAAAA.....',
      '....AAAAAAAA....',
      '...AAAAAAAAAA...',
      '...AAAAAAAAAA...',
      '...AwEAAAAwEA...',
      '...AEEAAAAEEA...',
      '...AApAAAApAA...',
      '...AAAAkkAAAA...',
      '..AAAAAAAAAAAA..',
      '.AA.AA.AA.AA.AA.',
      '.AB.AB.AB.AB.AB.',
      '.AA.AA.AA.AA.AA.',
      '.A...A..A..A...A',
      '................',
      '................',
    ],
  },
  rocket: {
    label: 'Rocket',
    eyes: '#ffffff',
    sprite: [
      '.......AA.......',
      '......AAAA......',
      '.....AAAAAA.....',
      '.....AAAAAA.....',
      '....AAwwwwAA....',
      '....AwBEBBwA....',
      '....AwBBBBwA....',
      '....AAwwwwAA....',
      '....AAAAAAAA....',
      '....AAkAAkAA....',
      '...BAAAAAAAAB...',
      '..BBAAAAAAAABB..',
      '..BB.AAAAAA.BB..',
      '......oyyo......',
      '.......yy.......',
      '.......o........',
    ],
  },
  planet: {
    label: 'Planet',
    eyes: '#2a2342',
    sprite: [
      '................',
      '................',
      '.....AAAAAA.....',
      '....AAAAAAAA....',
      '...AAAAAAAAAA...',
      '...AAEAAAAEAA...',
      '.B.AAAAAAAAAA.B.',
      '.BBAApAkkApAABB.',
      'BBBBBBBBBBBBBBBB',
      '..BBAAAAAAAABB..',
      '....AAAAAAAA....',
      '.....AAAAAA.....',
      '................',
      '..w..........w..',
      '................',
      '................',
    ],
  },
  ufo: {
    label: 'UFO',
    eyes: '#ffffff',
    sprite: [
      '................',
      '................',
      '......BBBB......',
      '.....BEggBB.....',
      '....BBgkgkBB....',
      '....BBggggBB....',
      '..AAAAAAAAAAAA..',
      '.AAyAAyAAyAAyAA.',
      'AAAAAAAAAAAAAAAA',
      '.AAAAAAAAAAAAAA.',
      '...kkkkkkkkkk...',
      '.....y.yy.y.....',
      '....y..yy..y....',
      '...y...yy...y...',
      '................',
      '................',
    ],
  },
} as const;
export type Base = keyof typeof BASES;

const blank = () => Array.from({ length: 16 }, () => '................');
const put = (rows: Record<number, string>) => blank().map((r, i) => rows[i] ?? r);

export const ACCESSORIES = {
  none: { label: 'None', sprite: blank() },
  antenna: { label: 'Antenna', sprite: put({ 0: '.......yy.......' }) },
  crown: { label: 'Crown', sprite: put({ 0: '.....y.yy.y.....' }) },
  star: { label: 'Star badge', sprite: put({ 11: '....y...........', 12: '...yyy..........', 13: '....y...........' }) },
  telescope: { label: 'Telescope', sprite: put({ 8: '..............s.', 9: '.............ss.', 10: '............kk..', 11: '...........kk...', 12: '...........k.k..' }) },
  sparkles: { label: 'Sparkles', sprite: put({ 1: 'w..............w', 2: '.w............w.', 13: 'w...............', 14: '...............w' }) },
} as const;
export type Accessory = keyof typeof ACCESSORIES;

export const MAIN_COLOURS = ['#e8ecf6', '#7fb7ff', '#b79cff', '#7ccf8a', '#f28fb0', '#ffd166', '#ff8a5c', '#7fe3d9'];
export const SECOND_COLOURS = ['#2b3a8a', '#6ec6ff', '#1d2a5a', '#3a1f5e', '#ffd166', '#f4a259', '#2a2342', '#c9d3ea'];
export const BACKGROUNDS = ['#16264f', '#2a1d4a', '#16352b', '#3d1a2a', '#123a3d', '#0b0f24'];

export interface Avatar { base: Base; c1: number; c2: number; bg: number; acc: Accessory }

export function randomAvatar(): Avatar {
  const pick = <T,>(a: readonly T[]) => a[(Math.random() * a.length) | 0];
  return {
    base: pick(Object.keys(BASES) as Base[]),
    c1: (Math.random() * MAIN_COLOURS.length) | 0,
    c2: (Math.random() * SECOND_COLOURS.length) | 0,
    bg: (Math.random() * BACKGROUNDS.length) | 0,
    acc: pick(Object.keys(ACCESSORIES) as Accessory[]),
  };
}

/** The avatar's layers, for drawing at any position and scale (e.g. inside the printable passport). */
export function avatarLayers(a: Avatar, x: number, y: number, px: number) {
  const base = BASES[a.base] ?? BASES.astronaut;
  const palette = { A: MAIN_COLOURS[a.c1] ?? MAIN_COLOURS[0], B: SECOND_COLOURS[a.c2] ?? SECOND_COLOURS[0], E: base.eyes };
  return spriteSvg(base.sprite as unknown as string[], x, y, px, { palette }) + spriteSvg(ACCESSORIES[a.acc]?.sprite ?? blank(), x, y, px);
}

/** A complete square avatar as an <svg> string (pixel-crisp at any size). */
export function avatarSvg(a: Avatar, cls = 'pixel-avatar') {
  return `<svg class="${cls}" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><rect width="16" height="16" fill="${BACKGROUNDS[a.bg] ?? BACKGROUNDS[0]}"/>${avatarLayers(a, 0, 0, 1)}</svg>`;
}

/** The guest's "mystery" avatar: a silhouette with a question mark. */
export const GUEST_SVG = `<svg class="pixel-avatar guest" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><rect width="16" height="16" fill="#1a1f3d"/>${spriteSvg(
  [
    '................',
    '.....dddddd.....',
    '....dddddddd....',
    '...dddd..dddd...',
    '...ddd.ww.ddd...',
    '...ddddd.wddd...',
    '...dddd.wdddd...',
    '...dddd..dddd...',
    '....dddwdddd....',
    '...dddddddddd...',
    '..dddddddddddd..',
    '..dddddddddddd..',
    '..dddddddddddd..',
    '..dddddddddddd..',
    '...dddddddddd...',
    '................',
  ],
  0,
  0,
  1,
)}</svg>`;
