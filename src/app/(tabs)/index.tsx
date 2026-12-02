import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { FilterChips } from '@/components/FilterChips';
import { LocateButton } from '@/components/map/LocateButton';
import { MapAttribution } from '@/components/map/MapAttribution';
import { MapSearchBar } from '@/components/map/MapSearchBar';
import { PoiMap, type PoiMapHandle } from '@/components/map/PoiMap';
import { SearchPanel } from '@/components/search/SearchPanel';
import type { Poi } from '@/data/pois';
import { useSelectedCategories, visibleCategories } from '@/state/filters';
import { requestLocationFromUser, useLocationState } from '@/state/location';
import { useSearchPanelOpen } from '@/state/searchPanel';
import { MAP_PANEL_WIDTH } from '@/theme/layout';
import { useTheme } from '@/theme/useTheme';

export default function MapScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const selected = useSelectedCategories();
  const { permission, position } = useLocationState();
  const searching = useSearchPanelOpen();
  const mapRef = useRef<PoiMapHandle>(null);
  const [baseMapFailed, setBaseMapFailed] = useState(false);
  const [mapKey, setMapKey] = useState(0);

  const openPoi = (poi: Poi) => router.push({ pathname: '/place/[key]', params: { key: poi.key } });

  const onLocate = () => {
    if (mapRef.current?.centerOnUser()) return;
    if (permission !== 'granted') {
      Alert.alert(t('map.locationOffTitle'), t('map.locationOffBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('map.allowLocation'), onPress: () => void requestLocationFromUser() },
      ]);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <View style={styles.flex} accessibilityLabel={t('map.a11yLabel')}>
        <PoiMap
          key={mapKey}
          ref={mapRef}
          visible={visibleCategories(selected)}
          onSelectPoi={openPoi}
          onBaseMapStatus={(status) => setBaseMapFailed(status === 'failed')}
        />
      </View>

      <View
        style={[
          styles.top,
          { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right },
        ]}
        pointerEvents="box-none">
        {/* While searching, the panel takes the search field's place. */}
        {searching ? null : <MapSearchBar />}
        <FilterChips variant="glass" />
        {baseMapFailed && (
          <View
            style={[styles.banner, { backgroundColor: theme.surface, borderColor: theme.border }]}
            accessibilityRole="alert">
            <Text style={[styles.bannerText, { color: theme.text }]}>{t('map.offlineBody')}</Text>
            <View style={styles.bannerActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.navigate('/nearby')}
                style={[styles.bannerButton, { backgroundColor: theme.primary }]}>
                <Text style={[styles.bannerButtonText, { color: theme.onPrimary }]}>
                  {t('map.showList')}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setBaseMapFailed(false);
                  setMapKey((k) => k + 1);
                }}
                style={[styles.bannerButton, { borderColor: theme.border, borderWidth: 1 }]}>
                <Text style={[styles.bannerButtonText, { color: theme.text }]}>
                  {t('map.retry')}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>

      {/* The map runs under the tab bar; the bottom inset includes it. */}
      <View
        style={[
          styles.bottomLeft,
          { left: 8 + insets.left, right: 84 + insets.right, bottom: insets.bottom + 8 },
        ]}
        pointerEvents="box-none">
        <MapAttribution />
      </View>
      <View style={[styles.bottomRight, { right: 16 + insets.right, bottom: insets.bottom + 16 }]}>
        <LocateButton onPress={onLocate} active={permission === 'granted' && position !== null} />
      </View>

      {searching ? <SearchPanel onShowCategory={() => mapRef.current?.centerOnUser()} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Glass controls float over the map, as in Apple Maps. On a wide display (iPhone Duo's inner
  // display) they keep to a column on the left.
  top: { position: 'absolute', top: 0, left: 0, right: 0, maxWidth: MAP_PANEL_WIDTH },
  banner: {
    marginHorizontal: 12,
    marginTop: 4,
    padding: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  bannerText: { fontSize: 15, lineHeight: 20 },
  bannerActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  bannerButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  bannerButtonText: { fontSize: 15, fontWeight: '600' },
  bottomLeft: { position: 'absolute', alignItems: 'flex-start' },
  bottomRight: { position: 'absolute' },
});
