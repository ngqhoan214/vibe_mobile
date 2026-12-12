import { StyleSheet } from 'react-native';
import { haptic } from '@/lib/haptics';
import { colors, radius, spacing } from '@/theme';
import { ScalePressable } from './Pressable';
import { Text } from './Text';

export type ChipProps = { label: string; active?: boolean; onPress?: () => void };

export function Chip({ label, active, onPress }: ChipProps) {
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={() => {
        haptic.select();
        onPress?.();
      }}
      style={[styles.chip, active && styles.active]}
    >
      <Text variant="caption" tone={active ? 'onAccent' : 'secondary'} style={styles.label}>
        {label}
      </Text>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    minHeight: 36,
    justifyContent: 'center',
  },
  active: { backgroundColor: colors.accent, borderColor: colors.accent },
  label: { fontWeight: '600' },
});
