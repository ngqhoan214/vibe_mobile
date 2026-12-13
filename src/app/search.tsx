import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SearchResults } from '@/components/search/SearchResults';
import { SearchSuggestions } from '@/components/search/SearchSuggestions';
import { Chip, IconButton, Screen, SearchBar, Text } from '@/components/ui';
import { VideoThumb } from '@/components/video/VideoGrid';
import { trendingTags } from '@/data/mock';
import { haptic } from '@/lib/haptics';
import { normalize, relatedVideos, Suggestion, suggestionFor, suggestQueries } from '@/lib/search';
import { useAppStore } from '@/store/useAppStore';
import { colors, sizes, spacing } from '@/theme';

const RELATED_THUMB = 108;

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text variant="headline">{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

/**
 * Tìm kiếm theo ngữ cảnh — xem docs/design/01-comments-and-contextual-search.md (mục B).
 * `seed` = id video đang xem ở Trang chủ → gợi ý mờ + video tương tự.
 */
export default function SearchScreen() {
  const { seed: seedId, q: initialQ } = useLocalSearchParams<{ seed?: string; q?: string }>();
  const videos = useAppStore((s) => s.videos);
  const users = useAppStore((s) => s.users);
  const meId = useAppStore((s) => s.meId);
  const recent = useAppStore((s) => s.recentSearches);
  const { addRecent, removeRecent, clearRecent } = useAppStore.getState();

  const seed = useMemo(() => videos.find((v) => v.id === seedId), [videos, seedId]);
  const seedAuthor = seed ? users[seed.userId] : undefined;
  const suggestion = suggestionFor(seed, seedAuthor);
  const related = useMemo(() => (seed ? relatedVideos(seed, videos) : []), [seed, videos]);

  const [text, setText] = useState(initialQ ?? '');
  /** truy vấn đã bấm Tìm; khác chữ đang gõ → đang ở pha gợi ý */
  const [submitted, setSubmitted] = useState(initialQ?.trim() ?? '');
  const typed = useDeferredValue(text.trim());

  const suggestions = useMemo(
    () => (typed ? suggestQueries(typed, videos, users, recent, { excludeUserId: meId }) : []),
    [typed, videos, users, recent, meId],
  );

  /** chạy một truy vấn (từ gợi ý, chip, lịch sử...) */
  const run = (q: string) => {
    const t = q.trim();
    if (!t) return;
    haptic.select();
    setText(t);
    setSubmitted(t);
    addRecent(t);
  };

  const pick = (s: Suggestion) => {
    if (s.user) {
      addRecent(s.query);
      router.push(`/user/${s.user.id}`);
      return;
    }
    run(s.query);
  };

  const seedChips = seed
    ? [
        ...seed.hashtags.map((h) => ({ key: `#${h}`, label: `#${h}`, icon: 'pricetag-outline' as const })),
        ...(seedAuthor ? [{ key: `@${seedAuthor.username}`, label: `@${seedAuthor.username}`, icon: 'person-outline' as const }] : []),
        { key: seed.sound, label: `♪ ${seed.sound}`, icon: 'musical-notes-outline' as const },
      ]
    : [];

  const header = (
    <View style={styles.topBar}>
      <IconButton icon="chevron-back" label="Quay lại" onPress={() => router.back()} />
      <View style={styles.flex}>
        <SearchBar value={text} onChangeText={setText} suggestion={suggestion} placeholder="Tìm video, người dùng, #hashtag" onSubmit={run} autoFocus />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tìm"
        hitSlop={8}
        onPress={() => run(text || suggestion || '')}
        style={({ pressed }) => [styles.go, pressed && styles.dim]}
      >
        <Text variant="bodyStrong" tone={text || suggestion ? 'accent' : 'tertiary'}>
          Tìm
        </Text>
      </Pressable>
    </View>
  );

  // ---------- Đã bấm Tìm: kết quả theo thẻ ----------
  const current = text.trim();
  if (submitted && normalize(current) === normalize(submitted)) {
    return (
      <Screen>
        {header}
        <SearchResults key={submitted} query={submitted} />
      </Screen>
    );
  }

  // ---------- Đang gõ: gợi ý theo chữ ----------
  if (current) {
    return (
      <Screen>
        {header}
        <SearchSuggestions
          query={typed || current}
          items={suggestions}
          onPick={pick}
          onFill={(sg) => setText(`${sg.query} `)}
          onSearchTyped={() => run(current)}
        />
      </Screen>
    );
  }

  // ---------- Chưa gõ: zero-state theo ngữ cảnh ----------
  return (
    <Screen>
      {header}
      <ScrollView contentContainerStyle={styles.zero} keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled">
        {seed && (
          <Section title="Từ video bạn vừa xem">
            <View style={styles.wrap}>
              {seedChips.map((c) => (
                <Chip key={c.key} label={c.label} onPress={() => run(c.key)} />
              ))}
            </View>
          </Section>
        )}

        {related.length > 0 && (
          <Section title="Video tương tự">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.relatedRow}>
              {related.map((v) => (
                <VideoThumb key={v.id} video={v} width={RELATED_THUMB} source={`related:${seed!.id}`} rounded={spacing.sm} />
              ))}
            </ScrollView>
          </Section>
        )}

        {recent.length > 0 && (
          <Section
            title="Tìm kiếm gần đây"
            action={
              <Pressable hitSlop={8} onPress={clearRecent} accessibilityRole="button">
                <Text variant="caption" tone="tertiary">
                  Xoá tất cả
                </Text>
              </Pressable>
            }
          >
            {recent.map((r) => (
              <Pressable key={r} onPress={() => run(r)} style={({ pressed }) => [styles.recentRow, pressed && styles.pressedRow]}>
                <Ionicons name="time-outline" size={sizes.iconSm} color={colors.textTertiary} />
                <Text variant="body" style={styles.flex} numberOfLines={1}>
                  {r}
                </Text>
                <IconButton icon="close" label={`Xoá ${r}`} size={sizes.iconSm} color={colors.textTertiary} onPress={() => removeRecent(r)} />
              </Pressable>
            ))}
          </Section>
        )}

        <Section title="Xu hướng">
          <View style={styles.wrap}>
            {trendingTags.map((t, i) => (
              <Chip key={t} label={`${i < 3 ? '🔥 ' : ''}#${t}`} onPress={() => run(`#${t}`)} />
            ))}
          </View>
        </Section>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  dim: { opacity: 0.6 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingBottom: spacing.sm },
  go: { paddingHorizontal: spacing.sm, minHeight: sizes.hitSlop, justifyContent: 'center' },
  zero: { paddingBottom: spacing.xxxl, gap: spacing.xxl, paddingTop: spacing.sm },
  section: { gap: spacing.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingHorizontal: spacing.lg },
  relatedRow: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  recentRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingLeft: spacing.lg, paddingRight: spacing.xs },
  pressedRow: { backgroundColor: colors.surfaceRaised },
});
