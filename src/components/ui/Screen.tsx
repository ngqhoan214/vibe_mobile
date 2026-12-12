import { StyleSheet, View, ViewProps } from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '@/theme';

export type ScreenProps = ViewProps & { edges?: Edge[]; padded?: boolean };

/** Khung màn hình chuẩn: nền, safe area. Mọi màn hình (trừ feed) dùng component này. */
export function Screen({ edges = ['top'], padded, style, children, ...rest }: ScreenProps) {
  return (
    <SafeAreaView edges={edges} style={styles.root}>
      <View {...rest} style={[styles.body, padded && styles.padded, style]}>
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  body: { flex: 1 },
  padded: { paddingHorizontal: spacing.lg },
});
