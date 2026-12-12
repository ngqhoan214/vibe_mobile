import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import { colors, gradients, sizes } from '@/theme';

export type AvatarProps = { uri: string; size?: number; ring?: boolean };

/** Avatar tròn; `ring` = viền gradient thương hiệu. */
export function Avatar({ uri, size = sizes.avatar, ring }: AvatarProps) {
  const img = (
    <Image
      source={{ uri }}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surfaceRaised }}
      contentFit="cover"
      transition={200}
      accessibilityIgnoresInvertColors
    />
  );
  if (!ring) return img;
  const pad = Math.max(2, Math.round(size / 24));
  return (
    <LinearGradient colors={gradients.brand} style={{ padding: pad, borderRadius: size }}>
      <View style={[styles.gap, { padding: pad, borderRadius: size }]}>{img}</View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({ gap: { backgroundColor: colors.bg } });
