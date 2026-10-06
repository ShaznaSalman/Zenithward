/**
 * Site-wide motion effects, loaded once by BaseLayout:
 *  - [data-reveal]   scroll-triggered entrance animations (variants in global.css)
 *  - [data-scramble] headings that "decode" from random glyphs when they scroll into view
 *  - [data-tilt]     holographic 3D tilt that follows the pointer
 *  - comet progress  a comet streaks across the top of the page as you scroll
 */
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Reveal ---------- */
const revealIO = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('is-visible');
        revealIO.unobserve(e.target);
      }
    }),
  { rootMargin: '0px 0px -8% 0px' },
);
document.querySelectorAll('[data-reveal]').forEach((el) => revealIO.observe(el));

/* ---------- Scramble / decode ---------- */
// digital noise: binary, brackets, slashes and block shades, with a few Greek letters (star names use them)
const GLYPHS = '01010110<>/\\|[]{}#%&*+=_-~^:;░▒▓█▀▄ΔΣΞΩλ';

function scramble(el: HTMLElement) {
  // Works on text nodes so markup inside the heading (e.g. <em> accents) survives.
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes: { node: Text; final: string; order: number[] }[] = [];
  let total = 0;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const final = n.nodeValue ?? '';
    nodes.push({ node: n as Text, final, order: [] });
    total += final.length;
  }
  if (!total) return;
  let idx = 0;
  for (const t of nodes) t.order = [...t.final].map(() => idx++ / total + Math.random() * 0.35);
  const duration = Math.min(1400, 400 + total * 35);
  el.classList.add('is-decoding');
  const start = performance.now();
  const step = (now: number) => {
    const t = (now - start) / duration;
    for (const n of nodes) {
      let out = '';
      for (let i = 0; i < n.final.length; i++) {
        const ch = n.final[i];
        out += ch === ' ' || t >= n.order[i] ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      n.node.nodeValue = out;
    }
    if (t < 1.35) requestAnimationFrame(step);
    else {
      for (const n of nodes) n.node.nodeValue = n.final;
      el.classList.remove('is-decoding');
      // one short glitch as the heading locks in
      el.classList.add('is-locked');
      setTimeout(() => el.classList.remove('is-locked'), 450);
    }
  };
  requestAnimationFrame(step);
}

if (!reduceMotion) {
  const scrIO = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          scramble(e.target as HTMLElement);
          scrIO.unobserve(e.target);
        }
      }),
    { rootMargin: '0px 0px -10% 0px' },
  );
  document.querySelectorAll<HTMLElement>('[data-scramble]').forEach((el) => scrIO.observe(el));
}

/* ---------- Holographic tilt ---------- */
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
if (!reduceMotion && finePointer) {
  document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((el) => {
    const max = Number(el.dataset.tilt || 8);
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.classList.add('is-tilting');
      el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * max}deg) rotateY(${(x - 0.5) * max}deg) scale(1.015)`;
      el.style.setProperty('--gx', `${x * 100}%`);
      el.style.setProperty('--gy', `${y * 100}%`);
    });
    el.addEventListener('pointerleave', () => {
      el.classList.remove('is-tilting');
      el.style.transform = '';
    });
  });
}

/* ---------- Comet scroll progress ---------- */
const bar = document.createElement('div');
bar.className = 'comet-progress';
const head = document.createElement('div');
head.className = 'comet-head';
document.body.append(bar, head);
const root = document.documentElement;
function onScroll() {
  const max = root.scrollHeight - innerHeight;
  const p = max > 0 ? Math.min(scrollY / max, 1) : 0;
  root.style.setProperty('--p', p.toFixed(4));
  root.style.setProperty('--o', p > 0.01 && p < 0.995 ? '1' : '0');
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* ---------- Constellation cursor ---------- */
import { initConstellationCursor } from './constellation-cursor';
initConstellationCursor();
