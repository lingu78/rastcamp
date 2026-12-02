import * as Linking from 'expo-linking';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { GlassSurface, liquidGlass } from '@/components/Glass';
import { useTheme } from '@/theme/useTheme';

/**
 * Always-visible map attribution (spec F1). OpenMapTiles requires a visible credit linking
 * to openmaptiles.org; OSM a credit linking to its copyright page.
 */
export function MapAttribution() {
  const { t } = useTranslation();
  const theme = useTheme();
  // On glass the text follows the theme (the glass adapts to it); on the white box it is dark.
  const glass = liquidGlass();
  const color = glass ? theme.text : '#1A1F1B';
  const link = (label: string, url: string, a11y: string) => (
    <Text
      style={{ color }}
      onPress={() => void Linking.openURL(url)}
      accessibilityRole="link"
      accessibilityLabel={a11y}
      suppressHighlighting={false}>
      {label}
    </Text>
  );
  const text = (
    <Text style={[styles.text, { color }]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
      {link('© OpenMapTiles', 'https://openmaptiles.org/', t('map.attributionOmtA11y'))}
      {' · '}
      {link(
        '© OpenStreetMap contributors',
        'https://www.openstreetmap.org/copyright',
        t('map.attributionOsmA11y'),
      )}
    </Text>
  );
  return glass ? (
    <GlassSurface style={styles.glassBox}>{text}</GlassSurface>
  ) : (
    <View style={styles.box}>{text}</View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: 'rgba(255,255,255,0.85)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
  },
  // Small and quiet, like the legal line in Apple Maps.
  glassBox: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  text: { fontSize: 11 },
});
