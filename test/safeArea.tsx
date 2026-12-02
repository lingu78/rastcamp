import type { ReactNode } from 'react';
import { SafeAreaProvider, type EdgeInsets } from 'react-native-safe-area-context';

/**
 * Safe area for screen tests: an iPhone in portrait by default; pass `insets` to mimic a
 * display with side insets (iPhone Duo's inner display).
 */
export function TestSafeArea({
  children,
  insets,
}: {
  children: ReactNode;
  insets?: Partial<EdgeInsets>;
}) {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34, ...insets },
      }}>
      {children}
    </SafeAreaProvider>
  );
}
