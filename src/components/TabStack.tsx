import { Stack } from 'expo-router';

import { useTheme } from '@/theme/useTheme';

/**
 * The native header of a tab (Närmast, Favoriter, Mer, Sök): a large title that shrinks when the
 * list scrolls. On iOS 26 and later the system draws it transparent with Liquid Glass and a soft
 * scroll edge, as in Apple's own apps; the lists below use `contentInsetAdjustmentBehavior`
 * "automatic" so they start under it.
 */
export function TabStack({ title }: { title: string }) {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerLargeTitle: true,
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        headerTintColor: theme.primary,
        headerTitleStyle: { color: theme.text },
        headerLargeTitleStyle: { color: theme.text },
        contentStyle: { backgroundColor: theme.surface },
      }}>
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
