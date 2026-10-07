/**
 * The visitor's observing location, shared by the Sky Atlas, the sky bar and the "Tonight" verdict.
 *
 * Order of preference:
 *  1. A position from the device (GPS / Wi-Fi), taken on the Sky Atlas with the visitor's permission.
 *  2. Coordinates the visitor typed or picked.
 *  3. Until then, a nearby city guessed from the device's time zone.
 * Everything stays in localStorage ('atlas-loc'); it is never sent anywhere.
 */
export type ObsLocation = {
  lat: number;
  lon: number;
  name: string;
  saved: boolean;
  /** 'device' = measured by the browser, 'manual' = typed or picked, 'guess' = time-zone city */
  source: 'device' | 'manual' | 'guess';
  /** Horizontal accuracy in metres (device fixes only) */
  accuracy?: number;
  /** When the device fix was taken (ms since epoch) */
  at?: number;
};

const KEY = 'atlas-loc';

const TZ_CITIES: Record<string, [number, number, string]> = {
  'Asia/Colombo': [6.93, 79.85, 'Colombo'], 'Asia/Kolkata': [28.61, 77.21, 'Delhi'], 'Asia/Calcutta': [28.61, 77.21, 'Delhi'],
  'Asia/Dubai': [25.2, 55.27, 'Dubai'], 'Asia/Karachi': [24.86, 67.0, 'Karachi'], 'Asia/Dhaka': [23.81, 90.41, 'Dhaka'],
  'Asia/Singapore': [1.35, 103.82, 'Singapore'], 'Asia/Kuala_Lumpur': [3.14, 101.69, 'Kuala Lumpur'], 'Asia/Tokyo': [35.68, 139.69, 'Tokyo'],
  'Asia/Shanghai': [31.23, 121.47, 'Shanghai'], 'Asia/Riyadh': [24.71, 46.68, 'Riyadh'], 'Australia/Sydney': [-33.87, 151.21, 'Sydney'],
  'Europe/London': [51.51, -0.13, 'London'], 'Europe/Paris': [48.86, 2.35, 'Paris'], 'Europe/Berlin': [52.52, 13.4, 'Berlin'],
  'America/New_York': [40.71, -74.01, 'New York'], 'America/Chicago': [41.88, -87.63, 'Chicago'], 'America/Denver': [39.74, -104.99, 'Denver'],
  'America/Los_Angeles': [34.05, -118.24, 'Los Angeles'], 'America/Toronto': [43.65, -79.38, 'Toronto'], 'America/Sao_Paulo': [-23.55, -46.63, 'São Paulo'],
  'Africa/Johannesburg': [-26.2, 28.05, 'Johannesburg'], 'Africa/Lagos': [6.52, 3.38, 'Lagos'], 'Africa/Cairo': [30.04, 31.24, 'Cairo'],
};

export function getLocation(): ObsLocation {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s && s.lat !== '' && s.lon !== '' && Number.isFinite(+s.lat) && Number.isFinite(+s.lon)) {
      const device = s.src === 'device';
      return { lat: +s.lat, lon: +s.lon, name: '', saved: true, source: device ? 'device' : 'manual', accuracy: device ? s.acc : undefined, at: device ? s.at : undefined };
    }
  } catch {}
  const g = TZ_CITIES[Intl.DateTimeFormat().resolvedOptions().timeZone] ?? [51.51, -0.13, 'London'];
  return { lat: g[0], lon: g[1], name: g[2], saved: false, source: 'guess' };
}

export function saveLocation(lat: number, lon: number, device?: { accuracy: number; at: number }) {
  try {
    localStorage.setItem(KEY, JSON.stringify(device ? { lat, lon, src: 'device', acc: device.accuracy, at: device.at } : { lat, lon, src: 'manual' }));
  } catch {}
  dispatchEvent(new CustomEvent('atlas-location'));
}

/**
 * Asks the device for its position (the browser shows its own permission prompt).
 * Takes the best fix it can get within ~12 s, so a GPS-capable phone settles on a precise reading.
 */
export function locate(): Promise<ObsLocation> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('This browser cannot report its location.'));
    let best: GeolocationPosition | null = null;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      navigator.geolocation.clearWatch(watch);
      clearTimeout(timer);
      if (!best) return reject(new Error('No position was received from the device.'));
      const { latitude, longitude, accuracy } = best.coords;
      saveLocation(+latitude.toFixed(5), +longitude.toFixed(5), { accuracy: Math.round(accuracy), at: best.timestamp });
      resolve(getLocation());
    };
    const watch = navigator.geolocation.watchPosition(
      (p) => {
        if (!best || p.coords.accuracy < best.coords.accuracy) best = p;
        if (p.coords.accuracy <= 30) finish(); // good enough: ~30 m
      },
      (err) => {
        if (best) return finish();
        done = true;
        navigator.geolocation.clearWatch(watch);
        clearTimeout(timer);
        reject(new Error(err.code === err.PERMISSION_DENIED ? 'Location permission was declined.' : 'The device could not determine its position.'));
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
    const timer = setTimeout(finish, 12000);
  });
}

/** Whether the browser has already been given permission (so asking will not show a prompt). */
export async function locationPermission(): Promise<PermissionState | 'unknown'> {
  try {
    return (await navigator.permissions.query({ name: 'geolocation' })).state;
  } catch {
    return 'unknown';
  }
}

export const latText = (lat: number) => `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'}`;
export const coordText = (lat: number, lon: number, dp = 4) =>
  `${Math.abs(lat).toFixed(dp)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(dp)}° ${lon >= 0 ? 'E' : 'W'}`;
export const accuracyText = (m?: number) => (m == null ? '' : m >= 1000 ? `±${(m / 1000).toFixed(1)} km` : `±${m} m`);
