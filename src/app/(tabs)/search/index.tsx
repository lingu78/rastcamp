import { Stack, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { PlaceRow } from '@/components/PlaceRow';
import { PoiRow } from '@/components/PoiRow';
import { ThemedText } from '@/components/ThemedText';
import { usePoiData } from '@/data/DataProvider';
import {
  getPlaceIndex,
  searchPlaces,
  type Place,
  type PlaceHit,
  type PlaceIndex,
} from '@/data/places';
import type { Poi } from '@/data/pois';
import { CATEGORIES } from '@/data/schema';
import { searchPois } from '@/data/search';
import { useLocationState, useReferencePoint } from '@/state/location';
import {
  clearSearchedPlace,
  requestCamera,
  selectSearchedPlace,
  useSearchedPlace,
} from '@/state/searchedPlace';
import { readableColumn, useSideInsets } from '@/theme/layout';
import { useTheme } from '@/theme/useTheme';
import { haversine } from '@/utils/geo';

const MAX_PLACES = 15;
const MAX_POIS = 15;
const POI_ZOOM = 14;

type Row = { kind: 'place'; hit: PlaceHit } | { kind: 'poi'; poi: Poi };
type Section = { key: 'places' | 'pois'; title: string; data: Row[] };

/**
 * Location search (offline): towns, districts, islands and national parks from the bundled
 * place names, plus the app's own places by name. Choosing a place moves the map there and
 * makes "Närmast" measure from it.
 *
 * This is the search tab: the search field is the system's, in the header (on iOS 26 and later it
 * sits at the bottom, in place of the tab bar, as in Apple's apps).
 */
export default function SearchScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const sideInsets = useSideInsets();
  const data = usePoiData();
  const reference = useReferencePoint();
  const { position } = useLocationState();
  const active = useSearchedPlace();
  const [query, setQuery] = useState('');
  // The place names are parsed after the first frame so the screen opens instantly.
  const [index, setIndex] = useState<PlaceIndex | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setIndex(getPlaceIndex()), 0);
    return () => clearTimeout(id);
  }, []);

  const sections = useMemo<Section[]>(() => {
    if (!query.trim()) return [];
    const from = position ?? reference;
    const places = index ? searchPlaces(index, query, { limit: MAX_PLACES, from }) : [];
    const pois = searchPois(data.pois, data.searchIndex, query, CATEGORIES)
      .map((poi) => ({ poi, d: haversine(from.lat, from.lon, poi.lat, poi.lon) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, MAX_POIS)
      .map(({ poi }) => poi);
    return [
      {
        key: 'places' as const,
        title: t('search.places'),
        data: places.map((hit): Row => ({ kind: 'place', hit })),
      },
      {
        key: 'pois' as const,
        title: t('search.pois'),
        data: pois.map((poi): Row => ({ kind: 'poi', poi })),
      },
    ].filter((s) => s.data.length > 0);
  }, [query, index, data, position, reference, t]);

  // Results open on the map tab: the place, or the sheet of a place in the app.
  const choosePlace = useCallback(
    (place: Place) => {
      selectSearchedPlace(place);
      router.navigate('/');
    },
    [router],
  );

  const choosePoi = useCallback(
    (poi: Poi) => {
      requestCamera(poi.lat, poi.lon, POI_ZOOM);
      router.navigate('/');
      router.push({ pathname: '/place/[key]', params: { key: poi.key } });
    },
    [router],
  );

  return (
    <>
      <Stack.Screen
        options={{
          headerSearchBarOptions: {
            placeholder: t('search.placeholder'),
            autoCapitalize: 'none',
            hideWhenScrolling: false,
            onChangeText: (event) => setQuery(event.nativeEvent.text),
            onCancelButtonPress: () => setQuery(''),
          },
        }}
      />
      <SectionList
        sections={sections}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.surface }}
        contentContainerStyle={[readableColumn, sideInsets]}
        keyExtractor={(row) => (row.kind === 'place' ? `p${row.hit.place.id}` : row.poi.key)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <ThemedText
            secondary
            variant="caption"
            accessibilityRole="header"
            style={styles.sectionTitle}>
            {section.title}
          </ThemedText>
        )}
        renderItem={({ item }) =>
          item.kind === 'place' ? (
            <PlaceRow
              place={item.hit.place}
              matchedAlias={item.hit.matchedAlias}
              from={position}
              onPress={choosePlace}
            />
          ) : (
            <PoiRow poi={item.poi} from={position ?? reference} onPress={choosePoi} />
          )
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <ThemedText secondary>
              {!query.trim()
                ? t('search.hint')
                : index
                  ? t('search.noResults', { query: query.trim() })
                  : t('search.loading')}
            </ThemedText>
            {!query.trim() && active ? (
              <Pressable
                onPress={() => {
                  clearSearchedPlace();
                  router.navigate('/');
                }}
                accessibilityRole="button"
                style={[styles.myPosition, { borderColor: theme.border }]}>
                <ThemedText style={{ color: theme.primary }}>
                  {t('search.useMyPosition')}
                </ThemedText>
              </Pressable>
            ) : null}
          </View>
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 6 },
  empty: { padding: 16, gap: 16 },
  myPosition: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
});
