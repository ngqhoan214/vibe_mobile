import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, radius, sizes, spacing, typography } from '@/theme';

export type SearchBarProps = { value: string; onChangeText: (t: string) => void; placeholder?: string };

export function SearchBar({ value, onChangeText, placeholder = 'Tìm kiếm' }: SearchBarProps) {
  return (
    <View style={styles.root}>
      <Ionicons name="search" size={sizes.iconSm} color={colors.textTertiary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        style={styles.input}
        returnKeyType="search"
        autoCorrect={false}
        keyboardAppearance="dark"
        selectionColor={colors.accent}
      />
      {value.length > 0 && (
        <Pressable accessibilityLabel="Xóa tìm kiếm" hitSlop={12} onPress={() => onChangeText('')}>
          <Ionicons name="close-circle" size={sizes.iconSm} color={colors.textTertiary} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: sizes.hitSlop,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
  },
  input: { flex: 1, color: colors.text, ...typography.body, paddingVertical: 0 },
});
