import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ScalePressable, Text } from '@/components/ui';
import { formatCount } from '@/lib/format';
import { useVideoThumbnail } from '@/lib/useVideoThumbnail';
import { useUploadStore } from '@/store/useUploadStore';
import { colors, gradients, radius, sizes, spacing } from '@/theme';
import { Video } from '@/types';

export const THUMB_RATIO = 16 / 11;

/** Lớp phủ khi video của mình đang tải lên / tải lỗi (docs/design/06-upload-video.md). */
function UploadOverlay({ videoId }: { videoId: string }) {
  const job = useUploadStore((s) => s.jobs[videoId]);
  if (!job) return null;
  if (job.status === 'error') {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Tải lên thất bại: ${job.error ?? ''}. Chạm để thử lại`}
        onPress={() => useUploadStore.getState().retry(videoId)}
        style={styles.overlay}
      >
        <Ionicons name="refresh-circle" size={sizes.iconLg} color={colors.danger} />
        <Text variant="micro" overlay center>
          Lỗi tải lên{'\n'}Chạm để thử lại
        </Text>
      </Pressable>
    );
  }
  const pct = job.progress >= 0 ? Math.round(job.progress * 100) : null;
  return (
    <View style={styles.overlay} pointerEvents="none">
      <Ionicons name="cloud-upload-outline" size={sizes.icon} color={colors.text} />
      <Text variant="micro" overlay>
        {pct === null ? 'Đang tải lên…' : `Đang tải ${pct}%`}
      </Text>
      <View style={styles.track}>
        <View style={[styles.bar, { width: `${pct ?? 100}%` }, pct === null && styles.barUnknown]} />
      </View>
    </View>
  );
}

export type VideoThumbProps = { video: Video; width: number; source?: string; rounded?: number };

/** Ô thumbnail video — dùng chung cho lưới (Hồ sơ, Tìm kiếm) và hàng ngang (Video tương tự). */
export function VideoThumb({ video, width, source = 'all', rounded = radius.sm / 2 }: VideoThumbProps) {
  const thumb = useVideoThumbnail(video);
  return (
    <ScalePressable
      scaleTo={0.97}
      accessibilityLabel={video.caption}
      onPress={() => router.push({ pathname: '/video/[id]', params: { id: video.id, source } })}
      style={{ width, height: width * THUMB_RATIO, borderRadius: rounded, overflow: 'hidden' }}
    >
      <Image source={thumb} style={styles.img} contentFit="cover" transition={150} />
      <LinearGradient colors={gradients.videoBottom} style={styles.shade} />
      <UploadOverlay videoId={video.id} />
      <View style={styles.stat}>
        <Ionicons name="play-outline" size={12} color={colors.text} />
        <Text variant="micro" overlay>
          {formatCount(video.likes * 7)}
        </Text>
      </View>
    </ScalePressable>
  );
}

export type VideoGridProps = {
  videos: Video[];
  columns?: number;
  header?: ReactElement;
  empty?: ReactElement;
  /** nguồn danh sách để màn hình xem video cuộn tiếp trong cùng danh sách */
  source?: string;
  bottomPadding?: number;
};

const GAP = spacing.xxs;

/** Lưới thumbnail video — dùng chung cho Khám phá, Tìm kiếm & Hồ sơ. */
export function VideoGrid({ videos, columns = 3, header, empty, source = 'all', bottomPadding = 0 }: VideoGridProps) {
  const { width } = useWindowDimensions();
  const w = (width - GAP * (columns - 1)) / columns;

  return (
    <FlatList
      data={videos}
      key={columns}
      numColumns={columns}
      keyExtractor={(v) => v.id}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      columnWrapperStyle={columns > 1 ? { gap: GAP } : undefined}
      contentContainerStyle={{ gap: GAP, paddingBottom: bottomPadding }}
      showsVerticalScrollIndicator={false}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => <VideoThumb video={item} width={w} source={source} />}
    />
  );
}

const styles = StyleSheet.create({
  img: { flex: 1, backgroundColor: colors.surfaceRaised },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '40%' },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, backgroundColor: colors.scrimStrong, padding: spacing.sm },
  track: { alignSelf: 'stretch', height: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.borderStrong, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.accent },
  barUnknown: { opacity: 0.4 },
  stat: { position: 'absolute', left: spacing.xs, bottom: spacing.xs, flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
});
