/**
 * The ISS's orbital elements as of the last build (/iss-tle.json): a fallback for the sky bar when
 * the live sources can't be reached. The sky bar ignores it once it is more than 10 days old.
 */
import type { APIRoute } from 'astro';

export const GET: APIRoute = async () => {
  let body = { t: 0, lines: null as [string, string] | null };
  try {
    const txt = await (await fetch('https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE')).text();
    const lines = txt.trim().split(/\r?\n/).map((l) => l.trim());
    const l1 = lines.find((l) => l.startsWith('1 '));
    const l2 = lines.find((l) => l.startsWith('2 '));
    if (l1 && l2) body = { t: Date.now(), lines: [l1, l2] };
  } catch {
    // offline build: the file just says "nothing available"
  }
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
};
