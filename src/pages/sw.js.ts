/**
 * Service worker, generated at build time so its cache name changes with every deploy
 * (old caches are cleaned up automatically). Served at /sw.js.
 *
 * Strategy:
 *  - Pages: network first, fall back to the cached copy, then to /offline/.
 *  - Built assets, images and fonts: cache first (they're content-hashed or rarely change).
 *  - Field-essential pages are pre-cached on install, with the CSS/JS they reference.
 */
import type { APIRoute } from 'astro';

const VERSION = `zw-${Date.now().toString(36)}`;
const PRECACHE = ['/', '/atlas/', '/sky/', '/events/', '/tools/', '/tools/moon/', '/tools/exposure/', '/tools/fov/', '/tools/bortle/', '/passport/', '/roadmap/', '/offline/'];

const code = `
const CACHE = '${VERSION}';
const PRECACHE = ${JSON.stringify(PRECACHE)};

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const url of PRECACHE) {
      try {
        const res = await fetch(url, { cache: 'reload' });
        if (!res.ok) continue;
        await cache.put(url, res.clone());
        // also grab the stylesheets and scripts each page needs
        const html = await res.text();
        const assets = [...html.matchAll(/(?:href|src)="(\\/_astro\\/[^"]+)"/g)].map((m) => m[1]);
        await Promise.all(assets.map((a) => cache.add(a).catch(() => {})));
      } catch (e) {}
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE && key !== 'sky-reminders') await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // pages: network first, cached copy when offline
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req);
        if (res.ok && url.origin === location.origin) cache.put(url.pathname, res.clone());
        return res;
      } catch (e) {
        return (await cache.match(url.pathname)) || (await cache.match('/offline/')) || Response.error();
      }
    })());
    return;
  }

  if (url.pathname === '/__reminders.json' || url.pathname === '/__watch.json') return; // reminder stores, read from the cache directly

  // same-origin assets & images, and Google Fonts: cache first
  const cacheable =
    (url.origin === location.origin && /^\\/(_astro|images)\\/|\\.(png|jpg|jpeg|webp|svg|woff2?)$/.test(url.pathname)) ||
    url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (cacheable) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
        return res;
      } catch (e) {
        return Response.error();
      }
    })());
  }
});

/* ---- sky-calendar reminders ----
   The pages keep a copy of the visitor's reminders in the 'sky-reminders' cache. Where the browser
   supports Periodic Background Sync (Chromium, site installed as an app), it wakes this worker now and
   then, even with no page open, and anything due is shown as a notification. */
async function deliverDue() {
  const cache = await caches.open('sky-reminders');
  const res = await cache.match('/__reminders.json');
  if (!res) return;
  const list = await res.json();
  const now = Date.now();
  let changed = false;
  for (const r of list) {
    if (!r.fired && r.fireAt <= now && r.eventAt > now - 6 * 3600e3) {
      await self.registration.showNotification(r.title, { body: r.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: r.id, data: { url: r.url } });
      r.fired = true;
      changed = true;
    }
  }
  if (changed) await cache.put('/__reminders.json', new Response(JSON.stringify(list), { headers: { 'Content-Type': 'application/json' } }));
}
// "Tell me if it clears tonight": the page saved tonight's usable dark slots; check the latest
// cloud forecast against them and notify once if a clear spell of 2 hours or more is still to come.
async function checkWatch() {
  const cache = await caches.open('sky-reminders');
  const res = await cache.match('/__watch.json');
  if (!res) return;
  const w = await res.json();
  const now = Date.now();
  if (w.notified || w.until < now) return;
  const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + w.lat.toFixed(2) + '&longitude=' + w.lon.toFixed(2) + '&hourly=cloud_cover&forecast_days=2&timezone=GMT');
  const j = await r.json();
  const hours = new Map(j.hourly.time.map((t, i) => [Date.parse(t + 'Z'), j.hourly.cloud_cover[i]]));
  const SLOT = 15 * 60000;
  let best = null, runStart = -1, last = -1;
  const close = () => {
    if (runStart < 0) return;
    const end = last + SLOT, start = Math.max(runStart, now), h = (end - start) / 3600e3;
    if (end > now && (!best || h > best.h)) best = { start, end, h };
    runStart = -1;
  };
  for (const s of w.slots) {
    const c = hours.get(Math.floor(s / 3600e3) * 3600e3);
    const ok = c != null && c < 40;
    if (ok && runStart >= 0 && s - last === SLOT) last = s;
    else { close(); if (ok) { runStart = s; last = s; } }
  }
  close();
  if (!best || best.h < 2) return;
  const t = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  await self.registration.showNotification('Tonight is clearing up', {
    body: 'The forecast now shows a clear spell from ' + t(best.start) + ' to ' + t(best.end) + '. Good luck out there!',
    icon: '/icon-192.png', badge: '/icon-192.png', tag: 'watch', data: { url: '/#tonight' },
  });
  w.notified = true;
  await cache.put('/__watch.json', new Response(JSON.stringify(w), { headers: { 'Content-Type': 'application/json' } }));
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'sky-reminders') event.waitUntil(Promise.all([deliverDue(), checkWatch().catch(() => {})]));
});

// tapping a notification opens (or focuses) the page it points to
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/events/';
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) if (new URL(w.url).pathname === url && 'focus' in w) return w.focus();
    return self.clients.openWindow(url);
  })());
});
`;

export const GET: APIRoute = () =>
  new Response(code, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' } });
