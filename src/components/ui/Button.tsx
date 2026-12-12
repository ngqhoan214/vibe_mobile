import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, StyleSheet, View, ViewStyle } from 'react-native';
import { haptic } from '@/lib/haptics';
import { colors, gradients, radius, sizes, spacing } from '@/theme';
import { ScalePressable } from './Pressable';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost';

export type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  style?: ViewStyle;
};

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, compact, style }: ButtonProps) {
  const content = (
    <View style={[styles.inner, compact && styles.compact]}>
      {loading ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={sizes.iconSm} color={colors.text} />}
          <Text variant="bodyStrong" tone={variant === 'primary' ? 'onAccent' : 'primary'}>
            {title}
          </Text>
        </>
      )}
    </View>
  );

  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled || loading}
      onPress={() => {
        haptic.tap();
        onPress?.();
      }}
      style={[styles.base, variant !== 'primary' && styles[variant], (disabled || loading) && styles.disabled, style]}
    >
      {variant === 'primary' ? (
        <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gradient}>
          {content}
        </LinearGradient>
      ) : (
        content
      )}
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.pill, overflow: 'hidden', minHeight: sizes.hitSlop },
  gradient: { flex: 1, justifyContent: 'center' },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  compact: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  secondary: { backgroundColor: colors.surfaceRaised, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong },
  ghost: { backgroundColor: colors.transparent },
  disabled: { opacity: 0.5 },
});
