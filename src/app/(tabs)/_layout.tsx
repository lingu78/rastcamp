import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslation } from 'react-i18next';

import { useSearchPanelOpen } from '@/state/searchPanel';
import { useTheme } from '@/theme/useTheme';

/**
 * The system tab bar: Liquid Glass on iOS 26 and later, floating over the map and shrinking when a
 * list scrolls; before iOS 26 the standard translucent tab bar. Icons are SF Symbols. It hides
 * while the search panel is open over the map, as Apple Maps shows nothing but map and search.
 *
 * The accessibility labels are set explicitly: otherwise iOS keeps announcing the labels of the
 * language the app started in after a language change in Mer (seen in the iOS 26 simulator).
 */
export default function TabLayout() {
  const { t } = useTranslation();
  const theme = useTheme();
  const searching = useSearchPanelOpen();

  return (
    <NativeTabs tintColor={theme.primary} minimizeBehavior="onScrollDown" hidden={searching}>
      <NativeTabs.Trigger name="index" testID="tab-map" accessibilityLabel={t('tabs.map')}>
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} />
        <NativeTabs.Trigger.Label>{t('tabs.map')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="nearby" testID="tab-nearby" accessibilityLabel={t('tabs.nearby')}>
        <NativeTabs.Trigger.Icon sf={{ default: 'location', selected: 'location.fill' }} />
        <NativeTabs.Trigger.Label>{t('tabs.nearby')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger
        name="favorites"
        testID="tab-favorites"
        accessibilityLabel={t('tabs.favorites')}>
        <NativeTabs.Trigger.Icon sf={{ default: 'star', selected: 'star.fill' }} />
        <NativeTabs.Trigger.Label>{t('tabs.favorites')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="more" testID="tab-more" accessibilityLabel={t('tabs.more')}>
        <NativeTabs.Trigger.Icon sf="ellipsis" />
        <NativeTabs.Trigger.Label>{t('tabs.more')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
