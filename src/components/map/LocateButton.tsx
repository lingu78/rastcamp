import { Pressable, StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { GlassSurface } from '@/components/Glass';
import { useTheme } from '@/theme/useTheme';

type Props = { onPress: () => void; active: boolean };

/** "Centrera på mig" (spec F4): a round glass button, like Apple Maps' location button. */
export function LocateButton({ onPress, active }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const color = active ? theme.primary : theme.textSecondary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('map.centerOnMe')}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      <GlassSurface interactive style={styles.button}>
        <Svg width={26} height={26} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={7} stroke={color} strokeWidth={2} fill="none" />
          <Circle cx={12} cy={12} r={2.6} fill={color} />
          <Path
            d="M12 2v3M12 19v3M2 12h3M19 12h3"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      </GlassSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
