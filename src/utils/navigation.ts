import { Alert } from 'react-native';

import type { Poi } from '@/data/pois';
import i18n from '@/i18n';

import { availableNavigationApps, openNavigationIn } from './links';

/**
 * "Navigera dit": with only one map app it opens straight away; with more (Google Maps or
 * Waze next to Apple Maps) the user picks one. A plain alert, not an action sheet: React
 * Native anchors action sheets only on iPad, and a phone with a regular-width display
 * (iPhone Duo's inner display) would present one as a popover without an anchor.
 */
export async function openNavigation(poi: Poi, label: string): Promise<void> {
  const apps = await availableNavigationApps();
  if (apps.length <= 1) {
    await openNavigationIn(apps[0] ?? 'apple', poi, label);
    return;
  }
  Alert.alert(i18n.t('place.navigateWith'), label, [
    ...apps.map((app) => ({
      text: i18n.t(`navigationApps.${app}`),
      onPress: () => void openNavigationIn(app, poi, label),
    })),
    { text: i18n.t('common.cancel'), style: 'cancel' as const },
  ]);
}
