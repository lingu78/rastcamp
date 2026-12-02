import { Linking, Platform } from 'react-native';

import type { Poi } from '@/data/pois';

const coord = (n: number) => n.toFixed(6);

/**
 * Map apps that "Navigera dit" (spec F6) can hand over to. Rastcamp never does routing
 * itself (DECISIONS §18): the chosen app opens with the place as destination and a driving
 * route, ready to start.
 */
export type NavigationApp = 'apple' | 'google' | 'waze' | 'geo';

type Candidate = {
  app: NavigationApp;
  /** URL scheme that tells whether the app is installed (listed in LSApplicationQueriesSchemes). */
  probe?: string;
};

/** In the order they are offered. Apple Maps is always there on iOS. */
const CANDIDATES: Record<'ios' | 'android', Candidate[]> = {
  ios: [
    { app: 'apple' },
    { app: 'google', probe: 'comgooglemaps://' },
    { app: 'waze', probe: 'waze://' },
  ],
  // geo: lets Android offer whichever map apps are installed.
  android: [{ app: 'google' }, { app: 'geo' }],
};

export function navigationUrl(
  poi: Poi,
  label: string,
  app: NavigationApp,
  os: typeof Platform.OS = Platform.OS,
): string {
  const lat = coord(poi.lat);
  const lon = coord(poi.lon);
  switch (app) {
    case 'apple':
      return `https://maps.apple.com/?daddr=${lat},${lon}&q=${encodeURIComponent(label)}&dirflg=d`;
    case 'google':
      return os === 'ios'
        ? `comgooglemaps://?daddr=${lat},${lon}&directionsmode=driving`
        : webDirectionsUrl(poi);
    case 'waze':
      return `waze://?ll=${lat},${lon}&navigate=yes`;
    case 'geo':
      return `geo:${lat},${lon}?q=${lat},${lon}(${encodeURIComponent(label)})`;
  }
}

/** Google Maps directions in the app if installed, otherwise in the browser. */
export const webDirectionsUrl = (poi: Poi) =>
  `https://www.google.com/maps/dir/?api=1&destination=${coord(poi.lat)},${coord(poi.lon)}&travelmode=driving`;

/** The map apps that can be opened on this device, in the order they are offered. */
export async function availableNavigationApps(
  os: typeof Platform.OS = Platform.OS,
): Promise<NavigationApp[]> {
  const candidates = CANDIDATES[os === 'ios' ? 'ios' : 'android'];
  const installed = await Promise.all(
    candidates.map(({ probe }) =>
      probe ? Linking.canOpenURL(probe).catch(() => false) : Promise.resolve(true),
    ),
  );
  return candidates.filter((_, i) => installed[i]).map(({ app }) => app);
}

/** Opens `app` with the place as destination; falls back to Google Maps on the web. */
export async function openNavigationIn(app: NavigationApp, poi: Poi, label: string): Promise<void> {
  try {
    await Linking.openURL(navigationUrl(poi, label, app));
  } catch {
    await Linking.openURL(webDirectionsUrl(poi)).catch(() => undefined);
  }
}

/** "Rapportera fel": a new OpenStreetMap note at the place, in the browser. */
export function reportUrl(poi: Poi): string {
  const lat = coord(poi.lat);
  const lon = coord(poi.lon);
  return `https://www.openstreetmap.org/note/new?lat=${lat}&lon=${lon}#map=18/${lat}/${lon}`;
}

/** Link to the OSM object itself (used when sharing). */
export function osmUrl(poi: Poi): string {
  const types: Record<string, string> = { n: 'node', w: 'way', r: 'relation' };
  const type = types[poi.osmId[0] ?? ''] ?? 'node';
  return `https://www.openstreetmap.org/${type}/${poi.osmId.slice(1)}`;
}

export function mapLinkUrl(poi: Poi): string {
  const lat = coord(poi.lat);
  const lon = coord(poi.lon);
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`;
}
