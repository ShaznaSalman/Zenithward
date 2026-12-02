/**
 * Pixel-art sprites for the printable Sky Passport. Each sprite is a grid of characters; each
 * character is a palette colour ('.' is transparent). spriteSvg() turns one into crisp SVG rects,
 * merging runs of the same colour so a 16×16 sprite is only a few dozen elements.
 */
export const PALETTE: Record<string, string> = {
  w: '#fffbe8', // white
  y: '#ffd166', // yellow
  o: '#f4a259', // orange
  r: '#e05a47', // red
  p: '#f28fb0', // pink
  b: '#7fb7ff', // blue
  c: '#7fe3d9', // cyan
  v: '#b79cff', // violet
  g: '#7ccf8a', // green
  d: '#4a4f80', // dusk / dust
  k: '#2a2342', // ink
  s: '#c9d3ea', // silver
  n: '#1d2a5a', // navy
};

type Sprite = string[];

/* 16 × 16 scenes, one per kind of object */
export const SCENES: Record<string, Sprite> = {
  Galaxy: [
    '................',
    '..w.........w...',
    '................',
    '......vvvv......',
    '....vv....vv....',
    '...v..bbbb..v...',
    '..v..b.yy.b..v..',
    '..v.b.ywwy.b.v..',
    '..v..b.yy.b..v..',
    '...v..bbbb..v...',
    '....vv....vv....',
    '......vvvv......',
    '................',
    '...w........w...',
    '................',
    '................',
  ],
  'Open cluster': [
    '................',
    '...w.......b....',
    '..www.....bbb...',
    '...w.......b....',
    '......b.........',
    '.....bbb...w....',
    '......b...www...',
    '..w........w....',
    '.www....w.......',
    '..w....www...b..',
    '........w...bbb.',
    '....b........b..',
    '...bbb...w......',
    '....b...www.....',
    '.........w......',
    '................',
  ],
  Nebula: [
    '................',
    '....pp....w.....',
    '...prrp.........',
    '..prrrrpp...pp..',
    '.prrooorrpppr...',
    '.prooyyoorrrp...',
    'prroyywyyorrp...',
    'prroyyyyyorp....',
    '.prrooyoorrp..w.',
    '..prrrorrrpp....',
    '...pprrrrp......',
    '.w...pprp.......',
    '......pp....pp..',
    '...........prp..',
    '............p...',
    '................',
  ],
  'Planetary nebula': [
    '................',
    '................',
    '.....cccccc.....',
    '....cvvvvvvc....',
    '...cvv....vvc...',
    '..cvv......vvc..',
    '..cv........vc..',
    '..cv...ww...vc..',
    '..cv...ww...vc..',
    '..cv........vc..',
    '..cvv......vvc..',
    '...cvv....vvc...',
    '....cvvvvvvc....',
    '.....cccccc.....',
    '................',
    '................',
  ],
  'Globular cluster': [
    '................',
    '..w.............',
    '......y.y.......',
    '....y.yyy.y.....',
    '...y.yyyyy.y....',
    '..y.yyyoyyy.y...',
    '...yyyowoyyy....',
    '..yyyowwwoyyy...',
    '...yyyowoyyy....',
    '..y.yyyoyyy.y...',
    '...y.yyyyy.y....',
    '....y.yyy.y.....',
    '......y.y....w..',
    '................',
    '................',
    '................',
  ],
  'Double star': [
    '................',
    '................',
    '.....y..........',
    '.....y..........',
    '...yyyyy........',
    '..yyywyyyy......',
    '...yyyyy........',
    '.....y......b...',
    '.....y......b...',
    '..........bbbbb.',
    '.........bbbwbbb',
    '..........bbbbb.',
    '............b...',
    '............b...',
    '................',
    '................',
  ],
  'Milky Way': [
    'w.............w.',
    '..........w..vvv',
    '...........vvvwv',
    '..w.....vvvwvvd.',
    '.......vvwvvddv.',
    '.....vvvwvddvv..',
    '....vvwvvddvv...',
    '..vvvwvdddvv..w.',
    '.vvwvvddvvv.....',
    'vvwvddvvv.......',
    'vwvddvvv....w...',
    'vvddvv..........',
    'vdvv.....w......',
    'vv..............',
    'v.....w.........',
    '................',
  ],
};

/* 8 × 8 icons along the journey path */
export const ICONS: Record<string, Sprite> = {
  rocket: ['...ww...', '..wbbw..', '..wbbw..', '..wwww..', '.rwwwwr.', '.r.oo.r.', '...yo...', '....y...'],
  telescope: ['......s.', '.....ss.', '....ks..', '...kk...', '..kk....', '..k.k...', '.k...k..', 'k.....k.'],
  comet: ['.......y', '......yw', '.....yy.', '...ooy..', '..oo....', '.r......', 'r.......', '........'],
  moon: ['..yyy...', '.yy.....', 'yy......', 'yy......', 'yy......', '.yy.....', '..yyy...', '........'],
  satellite: ['b......b', 'bb....bb', 'bb.ss.bb', 'bbsssobb', 'bbsssobb', 'bb.ss.bb', 'bb....bb', 'b......b'],
};

/* the Zenithward emblem (sky dome, zenith star) for the cover */
export const EMBLEM: Sprite = [
  '................',
  '.......y........',
  '......yyy.......',
  '....yyyyyyy.....',
  '......yyy.......',
  '.......y........',
  '................',
  '.....oooooo.....',
  '...oo......oo...',
  '..o..........o..',
  '.o.....y......o.',
  '.o.............o',
  'o......y.......o',
  'o..............o',
  'oooooooyoooooooo',
  '................',
];

/* the passport holder's "photo" */
export const ASTRONAUT: Sprite = [
  '................',
  '.....wwwwww.....',
  '....wwwwwwww....',
  '...wwbbbbbbww...',
  '...wbbcbbbbbw...',
  '...wbcbbbbbbw...',
  '...wbbbbbbbbw...',
  '...wwbbbbbbww...',
  '....wwwwwwww....',
  '...dwwwwwwwwd...',
  '..dwwwrwwrwwwd..',
  '..dwwwwwwwwwwd..',
  '..dwwwwyywwwwd..',
  '..dwwwwwwwwwwd..',
  '...dddddddddd...',
  '................',
];

/* a medal with ribbon, for badges */
export const MEDAL: Sprite = [
  '..rr....rr..',
  '..rrr..rrr..',
  '...rrrrrr...',
  '....rrrr....',
  '...yyyyyy...',
  '..yyowwoyy..',
  '.yyoyyyyoyy.',
  '.yyoyyyyoyy.',
  '.yyoyyyyoyy.',
  '..yyowwoyy..',
  '...yyyyyy...',
  '............',
];

/** Render a sprite as SVG rects at (x, y) with each pixel `size` units wide. */
export function spriteSvg(sprite: Sprite, x: number, y: number, size: number, opts: { mono?: string; opacity?: number; palette?: Record<string, string> } = {}) {
  const pal = opts.palette ? { ...PALETTE, ...opts.palette } : PALETTE;
  let out = '';
  sprite.forEach((row, j) => {
    let i = 0;
    while (i < row.length) {
      const ch = row[i];
      if (ch === '.' || !pal[ch]) { i++; continue; }
      let n = 1;
      while (i + n < row.length && row[i + n] === ch) n++;
      const fill = opts.mono ?? pal[ch];
      out += `<rect x="${(x + i * size).toFixed(2)}" y="${(y + j * size).toFixed(2)}" width="${(n * size + 0.02).toFixed(2)}" height="${(size + 0.02).toFixed(2)}" fill="${fill}"/>`;
      i += n;
    }
  });
  return `<g shape-rendering="crispEdges"${opts.opacity != null ? ` opacity="${opts.opacity}"` : ''}>${out}</g>`;
}
