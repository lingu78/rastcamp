import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Wide displays (iPhone Duo's inner display, DECISIONS §20): lists and text stay in a centred
 * column no wider than this instead of stretching edge to edge. On other iPhones the screen is
 * narrower, so nothing changes there.
 */
export const READABLE_WIDTH = 720;

/** contentContainerStyle for lists and scrolling text: the readable column. */
export const readableColumn = {
  width: '100%',
  maxWidth: READABLE_WIDTH,
  alignSelf: 'center',
} as const;

/** Map controls (search bar, filter chips) form a card on the left, like in Apple Maps. */
export const MAP_PANEL_WIDTH = 560;

/**
 * The display's left and right safe-area insets as padding. iPhone Duo's inner display has
 * them (Apple and Expo both ask apps to respect them); other iPhones in portrait do not.
 */
export function useSideInsets(): { paddingLeft: number; paddingRight: number } {
  const { left, right } = useSafeAreaInsets();
  return { paddingLeft: left, paddingRight: right };
}
