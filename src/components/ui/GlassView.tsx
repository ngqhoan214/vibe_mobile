import { BlurView } from 'expo-blur';
import { StyleSheet, View, ViewProps } from 'react-native';
import { blur, colors, radius } from '@/theme';

export type GlassViewProps = ViewProps & {
  rounded?: keyof typeof radius | 0;
  bordered?: boolean;
  intensity?: number;
};

/** Bề mặt kính mờ dùng chung (tab bar, sheet, nút nổi). */
export function GlassView({ rounded = 'lg', bordered = true, intensity = blur.intensity, style, children, ...rest }: GlassViewProps) {
  const r = rounded === 0 ? 0 : radius[rounded];
  return (
    <View
      {...rest}
      style={[
        { borderRadius: r, overflow: 'hidden', backgroundColor: colors.surfaceGlass },
        bordered && { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong },
        style,
      ]}
    >
      <BlurView intensity={intensity} tint={blur.tint} style={StyleSheet.absoluteFill} />
      {children}
    </View>
  );
}
