/**
 * Small positional-astronomy helpers (accurate to well under a degree, plenty for finding objects).
 * Coordinates are J2000; precession since 2000 shifts objects by ~0.35°, which we ignore.
 */
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

/** "05 35 17" → hours (decimal) */
export function parseRA(ra: string): number {
  const [h, m = 0, s = 0] = ra.trim().split(/\s+/).map(Number);
  return h + m / 60 + s / 3600;
}

/** "+41 16 09" or "−05 23 28" → degrees (decimal) */
export function parseDec(dec: string): number {
  const clean = dec.trim().replace('−', '-');
  const sign = clean.startsWith('-') ? -1 : 1;
  const [d, m = 0, s = 0] = clean.replace(/^[+-]/, '').split(/\s+/).map(Number);
  return sign * (d + m / 60 + s / 3600);
}

export function formatRA(ra: string): string {
  const [h, m, s] = ra.split(/\s+/);
  return `${h}h ${m}m ${s}s`;
}

export function formatDec(dec: string): string {
  const [d, m, s] = dec.split(/\s+/);
  return `${d}° ${m}′ ${s}″`;
}

/** Julian Date from a JS Date */
export function julianDate(date: Date): number {
  return date.getTime() / 86_400_000 + 2440587.5;
}

/** Local sidereal time in hours for a longitude (east positive) */
export function localSiderealTime(date: Date, lonDeg: number): number {
  const d = julianDate(date) - 2451545.0;
  const gmst = 280.46061837 + 360.98564736629 * d; // degrees
  const lst = (((gmst + lonDeg) % 360) + 360) % 360;
  return lst / 15;
}

export interface AltAz {
  alt: number; // degrees above horizon
  az: number; // degrees from north, through east
}

/** Altitude/azimuth of an object (RA hours, Dec degrees) for an observer */
export function altAz(raH: number, decDeg: number, latDeg: number, lonDeg: number, date: Date): AltAz {
  const ha = (localSiderealTime(date, lonDeg) - raH) * 15 * D2R;
  const dec = decDeg * D2R;
  const lat = latDeg * D2R;
  const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(ha);
  const alt = Math.asin(sinAlt);
  const y = -Math.sin(ha) * Math.cos(dec);
  const x = Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(ha);
  const az = (Math.atan2(y, x) * R2D + 360) % 360;
  return { alt: alt * R2D, az };
}

/** Highest altitude an object ever reaches from a latitude (at transit) */
export function maxAltitude(decDeg: number, latDeg: number): number {
  return 90 - Math.abs(latDeg - decDeg);
}

export function compass(az: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round(az / 22.5) % 16];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Month when an object is highest around 10 pm local time.
 * An object transits at midnight when the Sun is 12h of RA away; the Sun's RA is ~0h on 21 March,
 * and transit times get ~2 hours earlier each month, so 10 pm transit is ~1 month after midnight transit.
 */
export function bestEveningMonth(raH: number): string {
  const daysAfterEquinox = (((raH + 12) % 24) / 24) * 365.25 + 30;
  const date = new Date(Date.UTC(2001, 2, 21) + daysAfterEquinox * 86_400_000);
  return MONTHS[date.getUTCMonth()];
}
