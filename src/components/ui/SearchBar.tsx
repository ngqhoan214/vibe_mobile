import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, radius, sizes, spacing, typography } from '@/theme';
import { Text } from './Text';

export type SearchBarProps = {
  value?: string;
  onChangeText?: (t: string) => void;
  placeholder?: string;
  /** gợi ý mờ theo ngữ cảnh; Enter khi ô trống = tìm theo gợi ý */
  suggestion?: string;
  onSubmit?: (q: string) => void;
  autoFocus?: boolean;
  /** chế độ chỉ đọc: cả thanh là nút mở màn tìm kiếm */
  onPress?: () => void;
};

/** Ô tìm kiếm thống nhất toàn app. */
export function SearchBar({ value = '', onChangeText, placeholder = 'Tìm kiếm', suggestion, onSubmit, autoFocus, onPress }: SearchBarProps) {
  const showSuggestion = !value && !!suggestion;

  if (onPress) {
    return (
      <Pressable accessibilityRole="search" accessibilityLabel={placeholder} onPress={onPress} style={({ pressed }) => [styles.root, pressed && styles.pressed]}>
        <Ionicons name="search" size={sizes.iconSm} color={colors.textTertiary} />
        <Text variant="body" tone="tertiary" numberOfLines={1} style={styles.flex}>
          {placeholder}
        </Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.root}>
      <Ionicons name={showSuggestion ? 'sparkles' : 'search'} size={sizes.iconSm} color={showSuggestion ? colors.accent : colors.textTertiary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={showSuggestion ? suggestion : placeholder}
        placeholderTextColor={colors.textTertiary}
        style={styles.input}
        returnKeyType="search"
        autoCorrect={false}
        autoFocus={autoFocus}
        keyboardAppearance="dark"
        selectionColor={colors.accent}
        enablesReturnKeyAutomatically={!suggestion}
        onSubmitEditing={() => onSubmit?.(value.trim() || suggestion || '')}
      />
      {value.length > 0 && (
        <Pressable accessibilityLabel="Xóa tìm kiếm" hitSlop={12} onPress={() => onChangeText?.('')}>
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
  pressed: { backgroundColor: colors.surfaceGlass },
  flex: { flex: 1 },
  input: { flex: 1, color: colors.text, ...typography.body, paddingVertical: 0 },
});
