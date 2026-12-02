import { useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { GlassSurface } from '@/components/Glass';
import { ThemedText } from '@/components/ThemedText';
import { clearSearchedPlace, useSearchedPlace } from '@/state/searchedPlace';
import { useTheme } from '@/theme/useTheme';

/**
 * The place chosen in the search, as a glass chip on the map ("Åre ✕"). Searching itself is the
 * search button in the tab bar, within reach of the thumb as in Apple's apps; nothing shows here
 * until a place has been chosen. Tapping the name searches again.
 */
export function MapSearchBar() {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const place = useSearchedPlace();
  if (!place) return null;

  return (
    <GlassSurface interactive style={styles.chip}>
      <Pressable
        onPress={() => router.navigate('/search')}
        accessibilityRole="search"
        accessibilityLabel={`${t('search.placeholder')}: ${place.name}`}
        style={styles.open}>
        <Svg width={18} height={18} viewBox="0 0 24 24" accessible={false}>
          <Path
            d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11Z"
            stroke={theme.primary}
            strokeWidth={2}
            strokeLinejoin="round"
            fill="none"
          />
          <Circle cx={12} cy={10} r={2.3} fill={theme.primary} />
        </Svg>
        <ThemedText numberOfLines={1} style={styles.text}>
          {place.name}
        </ThemedText>
      </Pressable>
      <Pressable
        onPress={clearSearchedPlace}
        accessibilityRole="button"
        accessibilityLabel={t('search.clearPlace', { place: place.name })}
        hitSlop={10}
        style={styles.clear}>
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={9} fill={theme.textSecondary} />
          <Path
            d="m9 9 6 6M15 9l-6 6"
            stroke={theme.surface}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      </Pressable>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    marginHorizontal: 12,
    marginTop: 4,
    borderRadius: 22,
    minHeight: 44,
  },
  open: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 14,
    minHeight: 44,
  },
  text: { flexShrink: 1, fontSize: 16, fontWeight: '600' },
  clear: { paddingHorizontal: 12, minHeight: 44, justifyContent: 'center' },
});
