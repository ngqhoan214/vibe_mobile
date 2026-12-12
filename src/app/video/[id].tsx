import { useIsFocused, useLocalSearchParams, router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VideoFeed } from '@/components/feed/VideoFeed';
import { IconButton } from '@/components/ui';
import { relatedVideos, searchVideos } from '@/lib/search';
import { useAppStore } from '@/store/useAppStore';
import { colors, spacing } from '@/theme';
import { Video } from '@/types';

/** Lọc danh sách theo `source` để có thể cuộn tiếp trong cùng ngữ cảnh (hồ sơ, hashtag...). */
function useSourceList(source: string | undefined): Video[] {
  const s = useAppStore();
  return useMemo(() => {
    const src = source ?? 'all';
    const i = src.indexOf(':');
    const kind = i < 0 ? src : src.slice(0, i);
    const arg = i < 0 ? '' : src.slice(i + 1);
    switch (kind) {
      case 'search':
        return searchVideos(arg, s.videos, s.users);
      case 'related': {
        const seed = s.videos.find((v) => v.id === arg);
        return seed ? relatedVideos(seed, s.videos) : s.videos;
      }
      case 'videos':
        return s.videos.filter((v) => v.userId === arg);
      case 'liked':
        return s.videos.filter((v) => s.liked[v.id]);
      case 'saved':
        return s.videos.filter((v) => s.saved[v.id]);
      case 'tag':
        return s.videos.filter((v) => v.hashtags.includes(arg));
      default:
        return s.videos;
    }
  }, [source, s.videos, s.users, s.liked, s.saved]);
}

export default function VideoScreen() {
  const { id, source } = useLocalSearchParams<{ id: string; source?: string }>();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const list = useSourceList(source);
  // giữ danh sách cố định trong phiên xem (bỏ thích không làm nhảy video)
  const frozen = useMemo(() => list, [id, source]); // eslint-disable-line react-hooks/exhaustive-deps
  const index = Math.max(0, frozen.findIndex((v) => v.id === id));

  return (
    <View style={styles.root}>
      <VideoFeed videos={frozen} focused={focused} initialIndex={index} bottomInset={insets.bottom + spacing.sm} />
      <View style={[styles.back, { top: insets.top + spacing.xs }]}>
        <IconButton icon="chevron-back" label="Quay lại" glass onPress={() => router.back()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  back: { position: 'absolute', left: spacing.md },
});
