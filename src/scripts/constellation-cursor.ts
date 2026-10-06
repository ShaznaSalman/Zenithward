/**
 * Constellation cursor: moving the mouse over hero areas drops faint stars that link into
 * constellation lines and fade. Pause, and your shape is given a (made-up) constellation name.
 * Fine pointers only; disabled for reduced motion.
 */
const ZONES = '.galaxy-hero, .page-hero, .site-footer';
const SPACING = 72; // px of travel between stars
const LIFE = 3200; // ms a star lives
const NAME_AFTER = 900; // ms of stillness before naming

const ADJ = ['Wandering', 'Silent', 'Northern', 'Lesser', 'Crowned', 'Sleeping', 'Hidden', 'Burning', 'Frozen', 'Restless', 'Ancient', 'Drifting'];
const NOUN = ['Lantern', 'Heron', 'Compass', 'Kite', 'Lyre', 'Fox', 'Anchor', 'Telescope', 'Moth', 'Serpent', 'Harp', 'Comet-Catcher', 'Owl', 'Ferryman'];

type Star = { x: number; y: number; born: number; links: number[] };

export function initConstellationCursor() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '2' });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;
  let dpr = 1;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  addEventListener('resize', resize);

  const stars: Star[] = [];
  let last: { x: number; y: number } | null = null;
  let raf = 0;
  let stillTimer = 0;
  let label: { text: string; x: number; y: number; born: number } | null = null;

  const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#8ea8ff';

  addEventListener(
    'pointermove',
    (e) => {
      if (!(e.target as Element)?.closest?.(ZONES) || (e.target as Element).closest('a, button, input, select, textarea')) {
        last = null;
        return;
      }
      // stars live in page coordinates so they scroll with the content
      const x = e.clientX + scrollX;
      const y = e.clientY + scrollY;
      if (last && Math.hypot(x - last.x, y - last.y) < SPACING) return;
      const now = performance.now();
      const star: Star = { x, y, born: now, links: [] };
      // link to the previous star, and sometimes to the nearest older one, for branching shapes
      if (last && stars.length) star.links.push(stars.length - 1);
      let near = -1;
      let best = 150;
      for (let i = 0; i < stars.length - 2; i++) {
        const d = Math.hypot(stars[i].x - x, stars[i].y - y);
        if (d < best && now - stars[i].born < LIFE * 0.7) { best = d; near = i; }
      }
      if (near >= 0 && Math.random() < 0.6) star.links.push(near);
      stars.push(star);
      if (stars.length > 48) { stars.shift(); stars.forEach((s) => (s.links = s.links.map((l) => l - 1).filter((l) => l >= 0))); }
      last = { x, y };
      label = null;
      clearTimeout(stillTimer);
      stillTimer = window.setTimeout(nameIt, NAME_AFTER);
      if (!raf) raf = requestAnimationFrame(draw);
    },
    { passive: true },
  );

  function nameIt() {
    const now = performance.now();
    const alive = stars.filter((s) => now - s.born < LIFE * 0.8);
    if (alive.length < 5) return;
    const cx = alive.reduce((a, s) => a + s.x, 0) / alive.length;
    const top = Math.min(...alive.map((s) => s.y));
    const bottom = Math.max(...alive.map((s) => s.y));
    const pick = <T,>(a: T[]) => a[(Math.random() * a.length) | 0];
    // above the shape, unless that would tuck it under the header/sky bar
    const y = top - scrollY < 150 ? bottom + 34 : top - 22;
    label = { text: `The ${pick(ADJ)} ${pick(NOUN)}`, x: cx, y, born: now };
    // let the named shape linger a little longer
    alive.forEach((s) => (s.born = now - LIFE * 0.25));
    if (!raf) raf = requestAnimationFrame(draw);
  }

  function draw(now: number) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const ox = scrollX;
    const oy = scrollY;
    const col = accent();
    const starCol = document.documentElement.dataset.theme === 'red' ? col : '#fff';
    ctx.lineWidth = 1;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const a = 1 - (now - s.born) / LIFE;
      if (a <= 0) continue;
      for (const l of s.links) {
        const t = stars[l];
        const b = Math.min(a, 1 - (now - t.born) / LIFE);
        if (b <= 0) continue;
        ctx.strokeStyle = col;
        ctx.globalAlpha = b * 0.35;
        ctx.beginPath();
        ctx.moveTo(s.x - ox, s.y - oy);
        ctx.lineTo(t.x - ox, t.y - oy);
        ctx.stroke();
      }
      // star: soft glow + tiny cross
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = starCol;
      ctx.beginPath();
      ctx.arc(s.x - ox, s.y - oy, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = a * 0.35;
      ctx.strokeStyle = starCol;
      ctx.beginPath();
      ctx.moveTo(s.x - ox - 5, s.y - oy);
      ctx.lineTo(s.x - ox + 5, s.y - oy);
      ctx.moveTo(s.x - ox, s.y - oy - 5);
      ctx.lineTo(s.x - ox, s.y - oy + 5);
      ctx.stroke();
    }
    if (label) {
      const a = Math.min(1, (now - label.born) / 400) * Math.max(0, 1 - (now - label.born - 1800) / 900);
      ctx.globalAlpha = a;
      ctx.fillStyle = col;
      ctx.font = `italic 300 20px Fraunces, Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText(label.text, label.x - ox, label.y - oy);
      if (a <= 0 && now - label.born > 1000) label = null;
    }
    ctx.globalAlpha = 1;
    // drop dead stars from the front
    while (stars.length && now - stars[0].born > LIFE) {
      stars.shift();
      stars.forEach((s) => (s.links = s.links.map((l) => l - 1).filter((l) => l >= 0)));
    }
    raf = stars.length || label ? requestAnimationFrame(draw) : 0;
    if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
  }
}
