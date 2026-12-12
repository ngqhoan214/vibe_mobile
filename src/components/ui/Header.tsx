import { router } from 'expo-router';
import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing, sizes } from '@/theme';
import { IconButton } from './IconButton';
import { Text } from './Text';

export type HeaderProps = {
  title?: string;
  back?: boolean;
  /** thay nút bên trái (ví dụ nút ← tuỳ biến) */
  left?: ReactNode;
  right?: ReactNode;
  large?: boolean;
};

/** Header thống nhất cho mọi màn hình không phải feed. */
export function Header({ title, back, left, right, large }: HeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.side}>
        {left ?? (back && <IconButton icon="chevron-back" label="Quay lại" onPress={() => router.back()} />)}
      </View>
      <Text variant={large ? 'display' : 'headline'} numberOfLines={1} style={[styles.title, large && styles.large]}>
        {title}
      </Text>
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, minHeight: sizes.hitSlop + spacing.sm },
  side: { minWidth: sizes.hitSlop, flexDirection: 'row' },
  right: { justifyContent: 'flex-end' },
  title: { flex: 1, textAlign: 'center' },
  large: { textAlign: 'left', paddingHorizontal: spacing.sm },
});
