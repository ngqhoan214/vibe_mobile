import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTabBarSpace } from '@/components/navigation/GlassTabBar';
import { Chip, EmptyState, Header, Screen, SearchBar, Text } from '@/components/ui';
import { VideoGrid } from '@/components/video/VideoGrid';
import { trendingTags } from '@/data/mock';
import { useAppStore } from '@/store/useAppStore';
import { spacing } from '@/theme';

export default function DiscoverScreen() {
  const bottom = useTabBarSpace();
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const videos = useAppStore((s) => s.videos);
  const users = useAppStore((s) => s.users);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, '');
    return videos.filter((v) => {
      if (tag && !v.hashtags.includes(tag)) return false;
      if (!q) return true;
      const u = users[v.userId];
      return (
        v.caption.toLowerCase().includes(q) ||
        v.hashtags.some((h) => h.includes(q)) ||
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q)
      );
    });
  }, [videos, users, query, tag]);

  const header = (
    <View style={styles.header}>
      <View style={styles.pad}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Tìm video, người dùng, #hashtag" />
      </View>
      <Text variant="headline" style={styles.pad}>
        Xu hướng
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="Tất cả" active={!tag} onPress={() => setTag(null)} />
        {trendingTags.map((t) => (
          <Chip key={t} label={`#${t}`} active={tag === t} onPress={() => setTag(tag === t ? null : t)} />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <Screen>
      <Header title="Khám phá" large />
      <VideoGrid
        videos={results}
        header={header}
        bottomPadding={bottom}
        source={tag ? `tag:${tag}` : 'all'}
        empty={<EmptyState icon="search-outline" title="Không tìm thấy kết quả" message="Thử từ khóa hoặc hashtag khác." />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.md, paddingBottom: spacing.md },
  pad: { paddingHorizontal: spacing.lg },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.lg },
});
