import { router } from 'expo-router';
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
  const [tag, setTag] = useState<string | null>(null);
  const videos = useAppStore((s) => s.videos);

  const results = useMemo(() => (tag ? videos.filter((v) => v.hashtags.includes(tag)) : videos), [videos, tag]);

  const header = (
    <View style={styles.header}>
      <View style={styles.pad}>
        {/* một trải nghiệm tìm kiếm duy nhất: mở màn /search */}
        <SearchBar placeholder="Tìm video, người dùng, #hashtag" onPress={() => router.push('/search')} />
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
        empty={<EmptyState icon="film-outline" title="Chưa có video" message="Thử chọn hashtag khác." />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.md, paddingBottom: spacing.md },
  pad: { paddingHorizontal: spacing.lg },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.lg },
});
