import AsyncStorage from '@react-native-async-storage/async-storage';
import { renderRouter, screen } from 'expo-router/testing-library';

import { languagePreferenceStore, setLanguagePreference } from '@/state/language';

/** The titles of the native tabs (the system draws the tab bar from them). */
function tabTitles(): string[] {
  return screen.container
    .queryAll((node) => node.type === 'RNSTabsScreenIOS')
    .map((node) => node.props.title as string);
}

describe('tab navigation', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    languagePreferenceStore.set('auto');
  });

  it('has the map, three lists and search as native tabs, in Swedish (device locale)', async () => {
    await renderRouter('./src/app');
    expect(tabTitles()).toEqual(['Karta', 'Närmast', 'Favoriter', 'Mer', 'Sök']);
  });

  it('uses the Norwegian labels when the user picked bokmål', async () => {
    setLanguagePreference('nb');
    await renderRouter('./src/app');
    expect(tabTitles()).toEqual(['Kart', 'Nærmest', 'Favoritter', 'Mer', 'Søk']);
  });
});
