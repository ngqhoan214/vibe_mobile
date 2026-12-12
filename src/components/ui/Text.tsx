import { Text as RNText, TextProps as RNTextProps, StyleSheet } from 'react-native';
import { colors, shadow, typography, TypographyVariant } from '@/theme';

type Tone = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'danger' | 'onAccent';

const toneColor: Record<Tone, string> = {
  primary: colors.text,
  secondary: colors.textSecondary,
  tertiary: colors.textTertiary,
  accent: colors.accent,
  danger: colors.danger,
  onAccent: colors.textOnAccent,
};

export type TextProps = RNTextProps & {
  variant?: TypographyVariant;
  tone?: Tone;
  /** đổ bóng chữ khi đặt trên video */
  overlay?: boolean;
  center?: boolean;
};

export function Text({ variant = 'body', tone = 'primary', overlay, center, style, ...rest }: TextProps) {
  return (
    <RNText
      {...rest}
      style={[
        typography[variant],
        { color: toneColor[tone] },
        overlay && shadow.text,
        center && styles.center,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({ center: { textAlign: 'center' } });
