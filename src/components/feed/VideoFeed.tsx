import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, FlatListProps, Keyboard, LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CommentsPanel } from '@/components/comments/CommentsPanel';
import { useUIStore } from '@/store/useUIStore';
import { colors, motion, spacing } from '@/theme';
import { Video } from '@/types';
import { FeedContext, FeedContextValue } from './FeedContext';
import { VideoItem } from './VideoItem';

export type VideoFeedProps = {
  videos: Video[];
  bottomInset: number;
  /** màn hình chứa feed đang được focus (dừng video khi rời màn hình) */
  focused: boolean;
  initialIndex?: number;
  ListEmptyComponent?: React.ReactElement;
  /** báo video đang hiển thị (dùng cho tìm kiếm theo ngữ cảnh) */
  onActiveChange?: (video: Video | undefined) => void;
};

/** Tỉ lệ chiều cao bảng bình luận (xem docs/design/01-comments-and-contextual-search.md). */
const PANEL_RATIO = 0.62;

/** Danh sách video dọc, snap từng màn hình, chỉ phát video đang hiển thị. */
export function VideoFeed({ videos, bottomInset, focused, initialIndex = 0, ListEmptyComponent, onActiveChange }: VideoFeedProps) {
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const progress = useSharedValue(0);
  const setImmersive = useUIStore((s) => s.setImmersive);

  const onViewable = useRef<NonNullable<FlatListProps<Video>['onViewableItemsChanged']>>(({ viewableItems }) => {
    const first = viewableItems.find((v) => v.isViewable);
    if (first?.index != null) setActiveIndex(first.index);
  }).current;

  useEffect(() => {
    onActiveChange?.(videos[activeIndex]);
  }, [activeIndex, videos, onActiveChange]);

  // tab bar ẩn khi đang xem bình luận ở màn hình đang focus
  useEffect(() => {
    setImmersive(focused && commentsFor !== null);
  }, [focused, commentsFor, setImmersive]);

  // rời màn hình → đóng bình luận
  useEffect(() => {
    if (!focused && commentsFor) {
      setCommentsFor(null);
      progress.value = 0;
    }
  }, [focused, commentsFor, progress]);

  const onLayout = (e: LayoutChangeEvent) => setHeight(Math.round(e.nativeEvent.layout.height));

  const geometry = useMemo(() => {
    const panelHeight = Math.round(height * PANEL_RATIO);
    const avail = Math.max(1, height - panelHeight - insets.top - spacing.sm);
    return {
      panelHeight,
      scale: height ? avail / height : 1,
      translateY: insets.top + avail / 2 - height / 2,
    };
  }, [height, insets.top]);

  const openComments = useCallback(
    (videoId: string) => {
      setCommentsFor(videoId);
      progress.value = withSpring(1, motion.spring);
    },
    [progress],
  );

  const closeComments = useCallback(() => {
    Keyboard.dismiss();
    progress.value = withTiming(0, { duration: motion.normal });
    // gỡ bảng sau khi animation kết thúc
    setTimeout(() => setCommentsFor(null), motion.normal);
  }, [progress]);

  const ctx = useMemo<FeedContextValue>(
    () => ({ commentsFor, openComments, closeComments, progress, geometry }),
    [commentsFor, openComments, closeComments, progress, geometry],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: Video; index: number }) => (
      <VideoItem
        video={item}
        height={height}
        active={index === activeIndex}
        near={Math.abs(index - activeIndex) <= 1}
        bottomInset={bottomInset}
        focused={focused}
      />
    ),
    [height, activeIndex, bottomInset, focused],
  );

  return (
    <FeedContext.Provider value={ctx}>
      <View style={styles.root} onLayout={onLayout}>
        {height > 0 && (
          <FlatList
            data={videos}
            keyExtractor={(v) => v.id}
            renderItem={renderItem}
            extraData={commentsFor}
            scrollEnabled={commentsFor === null}
            pagingEnabled
            snapToInterval={height}
            snapToAlignment="start"
            decelerationRate="fast"
            disableIntervalMomentum
            showsVerticalScrollIndicator={false}
            initialScrollIndex={videos.length ? Math.min(initialIndex, videos.length - 1) : undefined}
            getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
            onViewableItemsChanged={onViewable}
            viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
            windowSize={3}
            initialNumToRender={2}
            maxToRenderPerBatch={2}
            removeClippedSubviews
            contentInsetAdjustmentBehavior="never"
            ListEmptyComponent={ListEmptyComponent}
            contentContainerStyle={!videos.length && styles.emptyContainer}
          />
        )}
        {commentsFor && height > 0 && (
          <CommentsPanel videoId={commentsFor} height={geometry.panelHeight} progress={progress} onClose={closeComments} />
        )}
      </View>
    </FeedContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  emptyContainer: { flexGrow: 1, justifyContent: 'center' },
});
