import { Linking } from 'react-native';

import type { Poi } from '@/data/pois';

import {
  availableNavigationApps,
  mapLinkUrl,
  navigationUrl,
  openNavigationIn,
  osmUrl,
  reportUrl,
} from '../links';

const poi: Poi = {
  key: 'w42/caravan_site',
  osmId: 'w42',
  cat: 'caravan_site',
  lat: 59.91,
  lon: 10.75,
  name: 'Bobil & Co',
  tags: {},
};

describe('links (F6)', () => {
  it('opens Apple Maps with a driving route to the place', () => {
    expect(navigationUrl(poi, 'Bobil & Co', 'apple', 'ios')).toBe(
      'https://maps.apple.com/?daddr=59.910000,10.750000&q=Bobil%20%26%20Co&dirflg=d',
    );
  });

  it('opens Google Maps and Waze with the place as destination', () => {
    expect(navigationUrl(poi, 'Bobil & Co', 'google', 'ios')).toBe(
      'comgooglemaps://?daddr=59.910000,10.750000&directionsmode=driving',
    );
    expect(navigationUrl(poi, 'Bobil & Co', 'google', 'android')).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=59.910000,10.750000&travelmode=driving',
    );
    expect(navigationUrl(poi, 'Bobil & Co', 'waze', 'ios')).toBe(
      'waze://?ll=59.910000,10.750000&navigate=yes',
    );
  });

  it('uses a geo: intent for any other app on Android', () => {
    expect(navigationUrl(poi, 'Bobil & Co', 'geo', 'android')).toBe(
      'geo:59.910000,10.750000?q=59.910000,10.750000(Bobil%20%26%20Co)',
    );
  });

  it('offers Google Maps and Waze on iOS only when installed', async () => {
    const canOpen = jest
      .spyOn(Linking, 'canOpenURL')
      .mockImplementation(async (url) => url === 'waze://');
    expect(await availableNavigationApps('ios')).toEqual(['apple', 'waze']);
    canOpen.mockRejectedValue(new Error('not allowed'));
    expect(await availableNavigationApps('ios')).toEqual(['apple']);
    expect(await availableNavigationApps('android')).toEqual(['google', 'geo']);
    canOpen.mockRestore();
  });

  it('falls back to Google Maps on the web when the app cannot be opened', async () => {
    const openURL = jest
      .spyOn(Linking, 'openURL')
      .mockRejectedValueOnce(new Error('no app'))
      .mockResolvedValue(true);
    await openNavigationIn('waze', poi, 'Bobil & Co');
    expect(openURL).toHaveBeenLastCalledWith(
      'https://www.google.com/maps/dir/?api=1&destination=59.910000,10.750000&travelmode=driving',
    );
    openURL.mockRestore();
  });

  it('reports errors as a new OSM note at the place', () => {
    expect(reportUrl(poi)).toBe(
      'https://www.openstreetmap.org/note/new?lat=59.910000&lon=10.750000#map=18/59.910000/10.750000',
    );
  });

  it('links to the OSM object and map', () => {
    expect(osmUrl(poi)).toBe('https://www.openstreetmap.org/way/42');
    expect(osmUrl({ ...poi, osmId: 'n7' })).toBe('https://www.openstreetmap.org/node/7');
    expect(mapLinkUrl(poi)).toContain('mlat=59.910000&mlon=10.750000');
  });
});
