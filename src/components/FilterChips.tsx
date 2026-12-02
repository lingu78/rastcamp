import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { CATEGORIES, type Category } from '@/data/schema';
import { clearFilters, toggleCategory, useSelectedCategories } from '@/state/filters';
import { CATEGORY_COLORS, CATEGORY_GLYPH_COLORS_DARK } from '@/theme/categories';
import { useColorSchemeName, useTheme } from '@/theme/useTheme';

import { CategoryIcon } from './CategoryIcon';
import { GlassSurface } from './Glass';

type Props = {
  /** `glass`: floating over the map (Liquid Glass on iOS 26+). `solid`: in a list. */
  variant?: 'solid' | 'glass';
};

/** Multi-select category chips (spec F3). No selection = everything is shown. */
export function FilterChips({ variant = 'solid' }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const scheme = useColorSchemeName();
  const selected = useSelectedCategories();
  const allActive = selected.length === 0;

  const chip = (
    key: string,
    label: string,
    active: boolean,
    onPress: () => void,
    category?: Category,
  ) => {
    const activeColor = category ? CATEGORY_COLORS[category] : theme.primary;
    const content = (
      <>
        {category && (
          <CategoryIcon
            category={category}
            variant="glyph"
            size={18}
            color={
              active
                ? '#FFFFFF'
                : scheme === 'dark'
                  ? CATEGORY_GLYPH_COLORS_DARK[category]
                  : CATEGORY_COLORS[category]
            }
          />
        )}
        <Text
          style={[
            styles.label,
            { color: active ? (category ? '#FFFFFF' : theme.onPrimary) : theme.text },
          ]}>
          {label}
        </Text>
      </>
    );
    const a11y = {
      accessibilityRole: 'button' as const,
      accessibilityState: { selected: active },
      accessibilityLabel: label,
    };
    if (variant === 'glass') {
      // Glass chips: tinted with the category colour when selected, like a selected glass button.
      return (
        <Pressable
          key={key}
          onPress={onPress}
          {...a11y}
          hitSlop={4}
          style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
          <GlassSurface interactive tint={active ? activeColor : undefined} style={styles.chip}>
            {content}
          </GlassSurface>
        </Pressable>
      );
    }
    return (
      <Pressable
        key={key}
        onPress={onPress}
        {...a11y}
        hitSlop={4}
        style={({ pressed }) => [
          styles.chip,
          styles.solidChip,
          {
            backgroundColor: active ? activeColor : theme.surface,
            borderColor: active ? activeColor : theme.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}>
        {content}
      </Pressable>
    );
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="toolbar"
      accessibilityLabel={t('filter.label')}>
      {chip('all', t('filter.all'), allActive, clearFilters)}
      {CATEGORIES.map((category) =>
        chip(
          category,
          t(`categories.${category}`),
          selected.includes(category),
          () => toggleCategory(category),
          category,
        ),
      )}
      <View style={styles.endSpacer} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 12, paddingVertical: 8, gap: 8, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  solidChip: {
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  label: { fontSize: 15, fontWeight: '600' },
  endSpacer: { width: 4 },
});
