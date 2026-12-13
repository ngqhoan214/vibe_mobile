import { Ionicons } from '@expo/vector-icons';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Avatar, IconButton, Text } from '@/components/ui';
import { formatCount } from '@/lib/format';
import { matchRange, Suggestion, SuggestionKind } from '@/lib/search';
import { colors, sizes, spacing } from '@/theme';

const ICON: Record<Exclude<SuggestionKind, 'user'>, keyof typeof Ionicons.glyphMap> = {
  recent: 'time-outline',
  tag: 'pricetag-outline',
  phrase: 'search',
  sound: 'musical-notes-outline',
};

/** Chữ có phần khớp truy vấn sáng hơn phần còn lại. */
function Highlighted({ label, query }: { label: string; query: string }) {
  const r = matchRange(label, query);
  if (!r) {
    return (
      <Text variant="body" numberOfLines={1}>
        {label}
      </Text>
    );
  }
  return (
    <Text variant="body" tone="secondary" numberOfLines={1}>
      {label.slice(0, r[0])}
      <Text variant="bodyStrong">{label.slice(r[0], r[1])}</Text>
      {label.slice(r[1])}
    </Text>
  );
}

export type SearchSuggestionsProps = {
  query: string;
  items: Suggestion[];
  /** chọn gợi ý → tìm ngay (người dùng → mở trang cá nhân) */
  onPick: (s: Suggestion) => void;
  /** ↖ điền gợi ý vào ô để gõ tiếp */
  onFill: (s: Suggestion) => void;
  /** dòng cuối: tìm đúng chữ đang gõ */
  onSearchTyped: () => void;
};

/** Danh sách gợi ý theo chữ đang gõ — docs/design/04-search-tabs-suggestions.md */
export function SearchSuggestions({ query, items, onPick, onFill, onSearchTyped }: SearchSuggestionsProps) {
  return (
    <FlatList
      data={items}
      keyExtractor={(s) => s.key}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={styles.list}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={item.label}
          onPress={() => onPick(item)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          {item.user ? (
            <Avatar uri={item.user.avatar} size={sizes.avatarSm} />
          ) : (
            <View style={styles.iconBox}>
              <Ionicons name={ICON[item.kind as Exclude<SuggestionKind, 'user'>]} size={sizes.iconSm} color={colors.textTertiary} />
            </View>
          )}
          <View style={styles.flex}>
            <Highlighted label={item.label} query={query} />
            {item.user && (
              <Text variant="caption" tone="tertiary" numberOfLines={1}>
                @{item.user.username} · {formatCount(item.user.followers)} follower
              </Text>
            )}
          </View>
          {!item.user && (
            <View style={styles.fillIcon}>
              <IconButton icon="arrow-up" label={`Điền “${item.query}”`} size={sizes.iconSm} color={colors.textTertiary} onPress={() => onFill(item)} />
            </View>
          )}
        </Pressable>
      )}
      ListFooterComponent={
        <Pressable accessibilityRole="button" onPress={onSearchTyped} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          <View style={styles.iconBox}>
            <Ionicons name="search" size={sizes.iconSm} color={colors.accent} />
          </View>
          <Text variant="body" tone="accent" numberOfLines={1} style={styles.flex}>
            Tìm “{query}”
          </Text>
        </Pressable>
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: spacing.xxxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingLeft: spacing.lg, paddingRight: spacing.xs, minHeight: sizes.hitSlop + spacing.sm },
  pressed: { backgroundColor: colors.surfaceRaised },
  iconBox: { width: sizes.avatarSm, alignItems: 'center' },
  flex: { flex: 1 },
  fillIcon: { transform: [{ rotate: '-45deg' }] },
});
