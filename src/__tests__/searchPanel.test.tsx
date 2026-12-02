import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SearchPanel } from '@/components/search/SearchPanel';
import { PoiDataProvider } from '@/data/DataProvider';
import i18n from '@/i18n';
import { locationStore } from '@/state/location';
import { filterStore } from '@/state/filters';
import { recentsStore } from '@/state/recents';
import { cameraRequestStore, searchedPlaceStore } from '@/state/searchedPlace';
import { searchPanelStore } from '@/state/searchPanel';

import { testPoiFile } from '../../test/fixtures';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const onShowCategory = jest.fn();

async function renderSearch() {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <PoiDataProvider file={testPoiFile}>
        <SearchPanel onShowCategory={onShowCategory} />
      </PoiDataProvider>
    </SafeAreaProvider>,
  );
  // The place names load right after the first frame.
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
}

describe('location search panel', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('sv');
    locationStore.set({ permission: 'granted', position: { lat: 59.33, lon: 18.06 } });
    searchedPlaceStore.set(null);
    cameraRequestStore.set(null);
    recentsStore.set([]);
    filterStore.set([]);
    searchPanelStore.set(true);
    mockPush.mockClear();
    onShowCategory.mockClear();
  });

  it('shows a hint before anything is typed', async () => {
    await renderSearch();
    expect(screen.getByLabelText('Sök ort eller plats')).toBeOnTheScreen();
    expect(screen.getByText(/Sök på ort, stadsdel, ö, nationalpark/)).toBeOnTheScreen();
  });

  it('finds a town without Nordic characters and jumps there', async () => {
    await renderSearch();
    await fireEvent.changeText(screen.getByLabelText('Sök ort eller plats'), 'ostersund');
    expect(await screen.findByText('Orter och områden')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /^Östersund, Tätort/ }));
    expect(searchedPlaceStore.get()).toMatchObject({ name: 'Östersund', type: 'town' });
    expect(cameraRequestStore.get()).toMatchObject({ lat: 63.176, lon: 14.636, zoom: 12 });
    expect(searchPanelStore.get()).toBe(false);
  });

  it('describes smaller places with the nearest town and country', async () => {
    await renderSearch();
    await fireEvent.changeText(screen.getByLabelText('Sök ort eller plats'), 'odensala');
    expect(await screen.findByText('Ort · nära Östersund · Sverige')).toBeOnTheScreen();
  });

  it('shows the alternative name that matched', async () => {
    await renderSearch();
    await fireEvent.changeText(screen.getByLabelText('Sök ort eller plats'), 'helsingfors');
    expect(
      await screen.findByRole('button', { name: /^Helsinki \(Helsingfors\), Stad · Finland/ }),
    ).toBeOnTheScreen();
  });

  it("also finds the app's own places and opens their details", async () => {
    await renderSearch();
    await fireEvent.changeText(screen.getByLabelText('Sök ort eller plats'), 'gasol');
    expect(await screen.findByText('Platser i appen')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /^Gasolbutiken/ }));
    expect(searchPanelStore.get()).toBe(false);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/place/[key]',
      params: { key: 'n6/lpg' },
    });
    expect(cameraRequestStore.get()).toMatchObject({ lat: 59.3, lon: 18.1 });
    expect(searchedPlaceStore.get()).toBeNull();
  });

  it('says when nothing matches', async () => {
    await renderSearch();
    await fireEvent.changeText(screen.getByLabelText('Sök ort eller plats'), 'xyzzy');
    expect(await screen.findByText('Inga träffar för ”xyzzy”.')).toBeOnTheScreen();
  });

  it('offers to go back to the device position while a place is chosen', async () => {
    searchedPlaceStore.set({
      name: 'Åre',
      type: 'village',
      lat: 63.4,
      lon: 13.08,
      country: 'SE',
      near: null,
    });
    await renderSearch();
    await fireEvent.press(screen.getByRole('button', { name: 'Visa platser nära min position' }));
    expect(searchedPlaceStore.get()).toBeNull();
    expect(searchPanelStore.get()).toBe(false);
  });

  it('offers the categories under "Hitta i närheten" and shows one on the map', async () => {
    await renderSearch();
    expect(screen.getByText('Hitta i närheten')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Visa Tömning på kartan' }));
    expect(filterStore.get()).toEqual(['dump_station']);
    expect(onShowCategory).toHaveBeenCalledWith('dump_station');
    expect(searchPanelStore.get()).toBe(false);
  });

  it('remembers chosen results under "Senaste" until they are cleared', async () => {
    await renderSearch();
    expect(screen.queryByText('Senaste')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Sök ort eller plats'), 'ostersund');
    await fireEvent.press(await screen.findByRole('button', { name: /^Östersund, Tätort/ }));
    await fireEvent.changeText(screen.getByLabelText('Sök ort eller plats'), 'gasol');
    await fireEvent.press(await screen.findByRole('button', { name: /^Gasolbutiken/ }));
    await fireEvent.changeText(screen.getByLabelText('Sök ort eller plats'), '');
    expect(screen.getByText('Senaste')).toBeOnTheScreen();
    // Newest first: the place in the app, then the town.
    const rows = screen.getAllByRole('button', { name: /^(Gasolbutiken|Östersund)/ });
    expect(rows.map((r) => String(r.props.accessibilityLabel).split(',')[0])).toEqual([
      'Gasolbutiken',
      'Östersund',
    ]);
    await fireEvent.press(screen.getByRole('button', { name: 'Rensa Senaste' }));
    expect(screen.queryByText('Senaste')).toBeNull();
    expect(recentsStore.get()).toEqual([]);
  });

  it('closes with the close button', async () => {
    await renderSearch();
    await fireEvent.press(screen.getByRole('button', { name: 'Stäng' }));
    expect(searchPanelStore.get()).toBe(false);
  });
});
