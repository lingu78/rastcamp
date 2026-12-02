import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Keyboard,
  Pressable,
  SectionList,
  StyleSheet,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { CategoryIcon } from '@/components/CategoryIcon';
import { GlassSurface, liquidGlass } from '@/components/Glass';
import { PlaceRow, type PlaceLike } from '@/components/PlaceRow';
import { PoiRow } from '@/components/PoiRow';
import { SearchField } from '@/components/SearchField';
import { ThemedText } from '@/components/ThemedText';
import { usePoiData } from '@/data/DataProvider';
import { getPlaceIndex, searchPlaces, type PlaceHit, type PlaceIndex } from '@/data/places';
import type { Poi } from '@/data/pois';
import { CATEGORIES, type Category } from '@/data/schema';
import { searchPois } from '@/data/search';
import { showOnlyCategory } from '@/state/filters';
import { useLocationState, useReferencePoint } from '@/state/location';
import { addRecentPlace, addRecentPoi, clearRecents, useRecents } from '@/state/recents';
import {
  clearSearchedPlace,
  requestCamera,
  selectSearchedPlace,
  useSearchedPlace,
} from '@/state/searchedPlace';
import { closeSearchPanel } from '@/state/searchPanel';
import { MAP_PANEL_WIDTH } from '@/theme/layout';
import { useColorSchemeName, useTheme } from '@/theme/useTheme';
import { haversine } from '@/utils/geo';

const MAX_PLACES = 15;
const MAX_POIS = 15;
const POI_ZOOM = 14;
/** From this width the panel is a card on the left with the map beside it (iPhone Duo open). */
const WIDE = 700;
const GROUP_RADIUS = 18;

type Row =
  | { kind: 'place'; place: PlaceLike; alias: string | null; id: string }
  | { kind: 'poi'; poi: Poi }
  | { kind: 'category'; category: Category };

type Section = {
  key: 'recents' | 'nearby' | 'places' | 'pois';
  title: string;
  action?: { label: string; onPress: () => void };
  data: Row[];
};

function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', (e) =>
      setHeight(e.endCoordinates.height),
    );
    const hide = Keyboard.addListener('keyboardWillHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

type Props = {
  /** After "Hitta i närheten": the map shows that category around the user. */
  onShowCategory?: (category: Category) => void;
};

/**
 * Location search as a glass panel over the map, like Apple Maps (DECISIONS §21): a card on the
 * left on a wide display, the full width on a phone, from the top down to the keyboard. Empty, it
 * offers recent choices ("Senaste") and the categories ("Hitta i närheten"); typing searches the
 * bundled place names and the app's own places, fully offline.
 */
export function SearchPanel({ onShowCategory }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const scheme = useColorSchemeName();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const keyboard = useKeyboardHeight();
  const data = usePoiData();
  const reference = useReferencePoint();
  const { position } = useLocationState();
  const active = useSearchedPlace();
  const recents = useRecents();
  const [query, setQuery] = useState('');
  // The place names are parsed after the first frame so the panel opens instantly.
  const [index, setIndex] = useState<PlaceIndex | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setIndex(getPlaceIndex()), 0);
    return () => clearTimeout(id);
  }, []);

  const glass = liquidGlass();
  const dark = scheme === 'dark';
  const groupFill = glass
    ? dark
      ? 'rgba(255,255,255,0.08)'
      : 'rgba(255,255,255,0.55)'
    : theme.background;
  const fieldFill = glass
    ? dark
      ? 'rgba(255,255,255,0.12)'
      : 'rgba(255,255,255,0.7)'
    : theme.background;

  const close = useCallback(() => {
    Keyboard.dismiss();
    closeSearchPanel();
  }, []);

  const choosePlace = useCallback(
    (place: PlaceLike) => {
      selectSearchedPlace(place);
      addRecentPlace(place);
      close();
    },
    [close],
  );

  const choosePoi = useCallback(
    (poi: Poi) => {
      requestCamera(poi.lat, poi.lon, POI_ZOOM);
      addRecentPoi(poi.key);
      close();
      router.push({ pathname: '/place/[key]', params: { key: poi.key } });
    },
    [close, router],
  );

  const chooseCategory = useCallback(
    (category: Category) => {
      showOnlyCategory(category);
      close();
      onShowCategory?.(category);
    },
    [close, onShowCategory],
  );

  const sections = useMemo<Section[]>(() => {
    const from = position ?? reference;
    if (!query.trim()) {
      const recentRows = recents.flatMap((r): Row[] => {
        if (r.kind === 'place') {
          return [
            {
              kind: 'place',
              place: r.place,
              alias: null,
              id: `r${r.place.name}${r.place.lat}${r.place.lon}`,
            },
          ];
        }
        const poi = data.byKey.get(r.key);
        return poi ? [{ kind: 'poi', poi }] : [];
      });
      const result: Section[] = [];
      if (recentRows.length > 0) {
        result.push({
          key: 'recents',
          title: t('search.recents'),
          action: { label: t('search.clear'), onPress: clearRecents },
          data: recentRows,
        });
      }
      result.push({
        key: 'nearby',
        title: t('search.findNearby'),
        data: CATEGORIES.map((category): Row => ({ kind: 'category', category })),
      });
      return result;
    }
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
        data: places.map((hit: PlaceHit): Row => ({
          kind: 'place',
          place: hit.place,
          alias: hit.matchedAlias,
          id: `p${hit.place.id}`,
        })),
      },
      {
        key: 'pois' as const,
        title: t('search.pois'),
        data: pois.map((poi): Row => ({ kind: 'poi', poi })),
      },
    ].filter((s) => s.data.length > 0);
  }, [query, index, data, position, reference, recents, t]);

  const wide = width >= WIDE;
  const frame: ViewStyle = {
    top: insets.top + 8,
    left: insets.left + 8,
    bottom: Math.max(keyboard, insets.bottom) + 8,
    ...(wide
      ? { width: Math.min(MAP_PANEL_WIDTH, Math.max(360, width * 0.42)) }
      : { right: insets.right + 8 }),
  };

  const renderRow = (item: Row) => {
    switch (item.kind) {
      case 'place':
        return (
          <PlaceRow
            place={item.place}
            matchedAlias={item.alias}
            from={position}
            onPress={choosePlace}
            plain
          />
        );
      case 'poi':
        return <PoiRow poi={item.poi} from={position ?? reference} onPress={choosePoi} plain />;
      case 'category': {
        const label = t(`categories.${item.category}`);
        return (
          <Pressable
            onPress={() => chooseCategory(item.category)}
            accessibilityRole="button"
            accessibilityLabel={t('search.showCategory', { category: label })}
            style={({ pressed }) => [
              styles.categoryRow,
              {
                borderColor: theme.border,
                backgroundColor: pressed ? theme.surfaceAlt : 'transparent',
              },
            ]}>
            <CategoryIcon category={item.category} size={36} />
            <ThemedText variant="subtitle">{label}</ThemedText>
          </Pressable>
        );
      }
    }
  };

  return (
    <GlassSurface style={[styles.panel, frame]}>
      <View style={styles.fill} accessibilityViewIsModal>
        <View style={styles.header}>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={t('search.placeholder')}
            autoFocus
            style={[styles.field, { backgroundColor: fieldFill, borderColor: 'transparent' }]}
          />
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            hitSlop={8}>
            <GlassSurface interactive style={styles.close}>
              <Svg width={18} height={18} viewBox="0 0 24 24">
                <Path
                  d="M6 6l12 12M18 6 6 18"
                  stroke={theme.text}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                />
              </Svg>
            </GlassSurface>
          </Pressable>
        </View>

        <SectionList
          sections={sections}
          keyExtractor={(row) =>
            row.kind === 'place' ? row.id : row.kind === 'poi' ? row.poi.key : row.category
          }
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            !query.trim() ? (
              <View style={styles.intro}>
                <ThemedText secondary variant="caption">
                  {t('search.hint')}
                </ThemedText>
                {active ? (
                  <Pressable
                    onPress={() => {
                      clearSearchedPlace();
                      close();
                    }}
                    accessibilityRole="button"
                    style={[styles.myPosition, { backgroundColor: groupFill }]}>
                    <ThemedText style={{ color: theme.primary }}>
                      {t('search.useMyPosition')}
                    </ThemedText>
                  </Pressable>
                ) : null}
              </View>
            ) : undefined
          }
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <ThemedText variant="subtitle" accessibilityRole="header" style={styles.sectionTitle}>
                {section.title}
              </ThemedText>
              {section.action ? (
                <Pressable
                  onPress={section.action.onPress}
                  accessibilityRole="button"
                  accessibilityLabel={`${section.action.label} ${section.title}`}
                  hitSlop={8}
                  style={styles.sectionAction}>
                  <ThemedText style={{ color: theme.primary }}>{section.action.label}</ThemedText>
                </Pressable>
              ) : null}
            </View>
          )}
          renderItem={({ item, index: i, section }) => (
            <View
              style={[
                styles.groupItem,
                { backgroundColor: groupFill },
                i === 0 && styles.groupFirst,
                i === section.data.length - 1 && styles.groupLast,
              ]}>
              {renderRow(item)}
            </View>
          )}
          ListEmptyComponent={
            query.trim() ? (
              <ThemedText secondary style={styles.empty}>
                {index ? t('search.noResults', { query: query.trim() }) : t('search.loading')}
              </ThemedText>
            ) : undefined
          }
        />
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', borderRadius: 28 },
  fill: { flex: 1, borderRadius: 28, overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 4,
  },
  field: { flex: 1, marginHorizontal: 0, marginTop: 0, borderRadius: 22 },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { paddingBottom: 16 },
  intro: { paddingHorizontal: 16, paddingTop: 8, gap: 12 },
  myPosition: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    minHeight: 44,
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 8,
  },
  sectionTitle: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  sectionAction: { minHeight: 44, justifyContent: 'center' },
  groupItem: { marginHorizontal: 12, overflow: 'hidden' },
  groupFirst: { borderTopLeftRadius: GROUP_RADIUS, borderTopRightRadius: GROUP_RADIUS },
  groupLast: { borderBottomLeftRadius: GROUP_RADIUS, borderBottomRightRadius: GROUP_RADIUS },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  empty: { padding: 16 },
});
