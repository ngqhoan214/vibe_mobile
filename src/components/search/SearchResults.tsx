import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { EmptyState, Tabs, Text } from '@/components/ui';
import { VideoGrid } from '@/components/video/VideoGrid';
import { searchUsers, searchVideos } from '@/lib/search';
import { useAppStore } from '@/store/useAppStore';
import { spacing } from '@/theme';
import { UserRow } from './UserRow';

export type ResultTab = 'top' | 'users' | 'videos' | 'photos';

const TABS: { key: ResultTab; label: string }[] = [
  { key: 'top', label: 'Top' },
  { key: 'users', label: 'Người dùng' },
  { key: 'videos', label: 'Video' },
  { key: 'photos', label: 'Ảnh' },
];

const TOP_USERS = 3;

const noResult = (q: string) => (
  <EmptyState icon="search-outline" title="Không tìm thấy kết quả" message={`Không có gì cho “${q}”. Thử từ khoá khác, gõ không dấu cũng được.`} />
);

/** Kết quả tìm kiếm theo thẻ: Top · Người dùng · Video · Ảnh — docs/design/04-search-tabs-suggestions.md */
export function SearchResults({ query }: { query: string }) {
  const videos = useAppStore((s) => s.videos);
  const users = useAppStore((s) => s.users);
  const meId = useAppStore((s) => s.meId);
  const [tab, setTab] = useState<ResultTab>('top');

  const videoResults = useMemo(() => searchVideos(query, videos, users), [query, videos, users]);
  const userResults = useMemo(() => searchUsers(query, users, meId), [query, users, meId]);
  const source = `search:${query}`;

  let body: React.ReactElement;
  if (tab === 'users') {
    body = (
      <FlatList
        data={userResults}
        keyExtractor={(u) => u.id}
        renderItem={({ item }) => <UserRow user={item} />}
        ListEmptyComponent={noResult(query)}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
      />
    );
  } else if (tab === 'videos') {
    body = <VideoGrid videos={videoResults} source={source} empty={noResult(query)} />;
  } else if (tab === 'photos') {
    body = <EmptyState icon="images-outline" title="Chưa có bài đăng ảnh" message={`Bài đăng dạng ảnh về “${query}” sẽ hiện ở đây.`} />;
  } else {
    const empty = userResults.length === 0 && videoResults.length === 0;
    body = (
      <VideoGrid
        videos={videoResults}
        source={source}
        header={
          userResults.length > 0 ? (
            <View style={styles.topUsers}>
              <View style={styles.sectionHead}>
                <Text variant="headline">Người dùng</Text>
                {userResults.length > TOP_USERS && (
                  <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setTab('users')}>
                    <Text variant="caption" tone="accent">
                      Xem tất cả
                    </Text>
                  </Pressable>
                )}
              </View>
              {userResults.slice(0, TOP_USERS).map((u) => (
                <UserRow key={u.id} user={u} />
              ))}
              {videoResults.length > 0 && (
                <Text variant="headline" style={styles.videosTitle}>
                  Video
                </Text>
              )}
            </View>
          ) : undefined
        }
        empty={empty ? noResult(query) : undefined}
      />
    );
  }

  return (
    <View style={styles.flex}>
      <Tabs items={TABS} value={tab} onChange={setTab} />
      <View style={styles.flex}>{body}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingVertical: spacing.sm },
  topUsers: { paddingTop: spacing.md, paddingBottom: spacing.sm, gap: spacing.xxs },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  videosTitle: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
});
