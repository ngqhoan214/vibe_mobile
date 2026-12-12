import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, ViewStyle } from 'react-native';
import { haptic } from '@/lib/haptics';
import { colors, radius, sizes } from '@/theme';
import { GlassView } from './GlassView';
import { ScalePressable } from './Pressable';

export type IconName = keyof typeof Ionicons.glyphMap;

export type IconButtonProps = {
  icon: IconName;
  label: string; // accessibilityLabel bắt buộc
  onPress?: () => void;
  size?: number;
  color?: string;
  glass?: boolean;
  style?: ViewStyle;
};

export function IconButton({ icon, label, onPress, size = sizes.icon, color = colors.text, glass, style }: IconButtonProps) {
  const icn = <Ionicons name={icon} size={size} color={color} />;
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => {
        haptic.tap();
        onPress?.();
      }}
      style={[styles.base, style]}
    >
      {glass ? (
        <GlassView rounded="pill" style={styles.glass}>
          {icn}
        </GlassView>
      ) : (
        icn
      )}
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  base: { minWidth: sizes.hitSlop, minHeight: sizes.hitSlop, alignItems: 'center', justifyContent: 'center' },
  glass: { width: sizes.hitSlop, height: sizes.hitSlop, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
});
