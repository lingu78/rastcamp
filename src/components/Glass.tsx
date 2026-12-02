import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { StyleSheet, View, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';

import { useColorSchemeName, useTheme } from '@/theme/useTheme';

/** True when the system draws Liquid Glass (iOS 26 and later). */
export function liquidGlass(): boolean {
  try {
    return isLiquidGlassAvailable();
  } catch {
    return false;
  }
}

type Props = {
  children?: ReactNode;
  /** Shape and layout; set `borderRadius` for the glass shape. */
  style?: StyleProp<ViewStyle>;
  /** Tint for a selected control (glass) or its fill (fallback). */
  tint?: ColorValue;
  /** The glass reacts to touches (buttons, chips). */
  interactive?: boolean;
};

/**
 * A floating control surface over the map, like Apple Maps' buttons: Liquid Glass on iOS 26 and
 * later, an opaque card with a hairline border and a soft shadow before that.
 */
export function GlassSurface({ children, style, tint, interactive = false }: Props) {
  const theme = useTheme();
  const scheme = useColorSchemeName();
  if (liquidGlass()) {
    return (
      <GlassView
        glassEffectStyle="regular"
        isInteractive={interactive}
        tintColor={tint}
        colorScheme={scheme}
        style={style}>
        {children}
      </GlassView>
    );
  }
  return (
    <View
      style={[
        styles.fallback,
        { backgroundColor: tint ?? theme.surface, borderColor: tint ?? theme.border },
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
});
