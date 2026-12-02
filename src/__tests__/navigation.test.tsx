import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderRouter, screen } from 'expo-router/testing-library';

import { languagePreferenceStore, setLanguagePreference } from '@/state/language';

const tabs = () => screen.container.queryAll((node) => node.type === 'RNSTabsScreenIOS');

/** The titles of the native tabs (the system draws the tab bar from them). */
const tabTitles = () => tabs().map((node) => node.props.title as string);

describe('tab navigation', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    languagePreferenceStore.set('auto');
  });

  it('has the map and three lists as native tabs, in Swedish (device locale)', async () => {
    await renderRouter('./src/app');
    expect(tabTitles()).toEqual(['Karta', 'Närmast', 'Favoriter', 'Mer']);
  });

  it('uses the Norwegian labels when the user picked bokmål', async () => {
    setLanguagePreference('nb');
    await renderRouter('./src/app');
    expect(tabTitles()).toEqual(['Kart', 'Nærmest', 'Favoritter', 'Mer']);
  });

  it('relabels the tabs for VoiceOver too when the language changes in the app', async () => {
    await renderRouter('./src/app');
    await act(() => setLanguagePreference('en'));
    expect(tabTitles()).toEqual(['Map', 'Nearby', 'Favourites', 'More']);
    expect(tabs().map((node) => node.props.tabBarItemAccessibilityLabel)).toEqual([
      'Map',
      'Nearby',
      'Favourites',
      'More',
    ]);
    expect(tabs().map((node) => node.props.tabBarItemTestID)).toEqual([
      'tab-map',
      'tab-nearby',
      'tab-favorites',
      'tab-more',
    ]);
  });
});
