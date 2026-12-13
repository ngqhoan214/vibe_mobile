import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, FlatListProps, Keyboard, LayoutChangeEvent, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CommentsPanel } from '@/components/comments/CommentsPanel';
import { db } from '@/services/db';
import { useUIStore } from '@/store/useUIStore';
import { colors, spacing } from '@/theme';
import { Video } from '@/types';
import { CreatorPanel } from './CreatorPanel';
import { FeedContext, FeedContextValue, landscapeCommentsWidth, SHEET_TIMING } from './FeedContext';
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
/** Tỉ lệ cắt bớt mỗi đầu (trên/dưới) của video khi thu nhỏ — yêu cầu chủ dự án: 17%. */
const CROP = 0.17;

/** Danh sách video dọc, snap từng màn hình, chỉ phát video đang hiển thị. */
export function VideoFeed({ videos, bottomInset, focused, initialIndex = 0, ListEmptyComponent, onActiveChange }: VideoFeedProps) {
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  const { width: windowW, height: windowH } = useWindowDimensions();
  /** bề ngang theo bố cục dọc thật — không đổi nếu cửa sổ bị xoay ngang */
  const [layoutW, setLayoutW] = useState(0);
  const width = layoutW || windowW;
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

  // lịch sử xem: rời một video (lướt đi / rời màn hình) → ghi thời gian đã ở lại video đó
  const activeId = videos[activeIndex]?.id;
  useEffect(() => {
    if (!activeId || !focused) return;
    const at = Date.now();
    return () => db.logEvent('view', activeId, { ms: Date.now() - at });
  }, [activeId, focused]);

  // ---- Trang nhà sáng tạo kéo theo tay (docs/design/03 mục A) ----
  const creatorX = useSharedValue(0);
  const [creatorOpen, setCreatorOpen] = useState(false);
  /** video đang xem toàn màn hình ngang — khoá cuộn, ẩn mọi thứ khác */
  const [fullscreenFor, setFullscreen] = useState<string | null>(null);
  const [fsComments, setFsComments] = useState(false);
  useEffect(() => {
    if (!fullscreenFor) setFsComments(false);
  }, [fullscreenFor]);
  const settleCreator = useCallback(
    (open: boolean) => {
      setCreatorOpen(open);
      creatorX.value = withTiming(open ? -width : 0, SHEET_TIMING);
    },
    [creatorX, width],
  );
  // tác giả của video đang xem — trang được dựng sẵn để kéo ra là có ngay
  const creatorId = videos[activeIndex]?.userId;
  const feedShift = useAnimatedStyle(() => ({ transform: [{ translateX: creatorX.value * 0.3 }] }));

  // tab bar ẩn khi đang xem bình luận / trang nhà sáng tạo
  useEffect(() => {
    setImmersive(focused && (commentsFor !== null || creatorOpen || fullscreenFor !== null));
  }, [focused, commentsFor, creatorOpen, fullscreenFor, setImmersive]);

  // rời màn hình → thoát toàn màn hình
  useEffect(() => {
    if (!focused) setFullscreen(null);
  }, [focused]);

  // rời màn hình → đóng trang nhà sáng tạo
  useEffect(() => {
    if (!focused && creatorOpen) {
      setCreatorOpen(false);
      creatorX.value = 0;
    }
  }, [focused, creatorOpen, creatorX]);

  // rời màn hình → đóng bình luận
  useEffect(() => {
    if (!focused && commentsFor) {
      setCommentsFor(null);
      progress.value = 0;
    }
  }, [focused, commentsFor, progress]);

  /*
   * Nếu cửa sổ bị xoay ngang (app khoá dọc, phòng hờ) → bỏ qua bố cục ngang.
   * Feed chỉ hiển thị dọc: bỏ qua bố cục ngang để không dựng lại sai rồi lệch vị trí khi quay về.
   */
  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    if (w > h) return;
    setHeight(Math.round(h));
    setLayoutW(Math.round(w));
  };

  /**
   * Hình học khi mở bình luận (docs/design/01 mục A4):
   * video cắt CROP trên + CROP dưới, phần giữa phóng vừa vùng trống phía trên bảng bình luận.
   */
  /** tỉ lệ rộng/cao của video đang mở bình luận (> 1 = video ngang) */
  const commentAspect = useMemo(() => {
    const v = commentsFor ? videos.find((x) => x.id === commentsFor) : undefined;
    return v?.width && v.height ? v.width / v.height : 0;
  }, [commentsFor, videos]);

  const geometry = useMemo(() => {
    const top = insets.top + spacing.xs;
    /*
     * Video NGANG chỉ cần một dải thấp (rộng màn hình ÷ tỉ lệ) → bảng bình luận chiếm hết phần còn lại,
     * to hơn hẳn so với 62% của video dọc (docs/design/03 mục C).
     */
    const landscapeH = commentAspect > 1.05 ? width / commentAspect : 0;
    const panelHeight = landscapeH
      ? Math.max(Math.round(height * PANEL_RATIO), Math.round(height - top - landscapeH - spacing.sm))
      : Math.round(height * PANEL_RATIO);
    const avail = Math.max(1, height - panelHeight - top - spacing.sm);
    const visible = height * (1 - 2 * CROP); // chiều cao phần video còn lại sau khi cắt
    const scale = height ? Math.min(1, avail / visible) : 1;
    const shownW = width * scale;
    return {
      width,
      panelHeight,
      scale,
      translateY: top + avail / 2 - height / 2,
      clipTop: top,
      clipBottom: height - top - avail,
      clipSide: Math.max(0, (width - shownW) / 2),
    };
  }, [height, width, insets.top, commentAspect]);

  // mở/đóng bằng timing + easing (KHÔNG spring) → vào thẳng vị trí, không nảy lên xuống
  const openComments = useCallback(
    (videoId: string) => {
      setCommentsFor(videoId);
      progress.value = withTiming(1, SHEET_TIMING);
    },
    [progress],
  );

  const closeComments = useCallback(() => {
    Keyboard.dismiss();
    progress.value = withTiming(0, SHEET_TIMING, (done) => {
      if (done) runOnJS(setCommentsFor)(null);
    });
  }, [progress]);

  // tự cuộn: hết video → sang video kế; hết danh sách → về đầu (docs/design/02 mục B)
  const listRef = useRef<FlatList<Video>>(null);
  const activeRef = useRef(activeIndex);
  activeRef.current = activeIndex;
  // chiều cao đổi (xoay màn hình, đổi tab) → giữ đúng video đang xem, không dừng giữa 2 video
  useEffect(() => {
    if (height > 0) listRef.current?.scrollToOffset({ offset: activeRef.current * height, animated: false });
  }, [height]);
  // xem ngang xong, cửa sổ dọc lại → căn đúng video đang xem
  const portrait = windowW < windowH;
  useEffect(() => {
    if (portrait && height > 0) listRef.current?.scrollToOffset({ offset: activeRef.current * height, animated: false });
  }, [portrait, height]);
  const onVideoEnded = useCallback(() => {
    if (!videos.length) return;
    const next = (activeRef.current + 1) % videos.length;
    listRef.current?.scrollToIndex({ index: next, animated: true });
  }, [videos.length]);

  const ctx = useMemo<FeedContextValue>(
    () => ({ commentsFor, openComments, closeComments, onVideoEnded, progress, geometry, creatorX, creatorOpen, settleCreator, fullscreenFor, setFullscreen, fsComments, setFsComments }),
    [commentsFor, openComments, closeComments, onVideoEnded, progress, geometry, creatorX, creatorOpen, settleCreator, fullscreenFor, fsComments],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: Video; index: number }) => (
      <VideoItem
        video={item}
        height={height}
        active={index === activeIndex}
        near={Math.abs(index - activeIndex) <= 1}
        bottomInset={bottomInset}
        // đang xem trang nhà sáng tạo → video dừng
        focused={focused && !creatorOpen}
      />
    ),
    [height, activeIndex, bottomInset, focused, creatorOpen],
  );

  return (
    <FeedContext.Provider value={ctx}>
      <View style={styles.root} onLayout={onLayout}>
        {height > 0 && (
          <Animated.View style={[styles.flex, feedShift]}>
          <FlatList
            ref={listRef}
            data={videos}
            keyExtractor={(v) => v.id}
            renderItem={renderItem}
            extraData={[commentsFor, fullscreenFor]}
            scrollEnabled={commentsFor === null && fullscreenFor === null}
            pagingEnabled
            snapToInterval={height}
            snapToAlignment="start"
            decelerationRate="fast"
            disableIntervalMomentum
            showsVerticalScrollIndicator={false}
            initialScrollIndex={videos.length ? Math.min(initialIndex, videos.length - 1) : undefined}
            getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
            onViewableItemsChanged={onViewable}
            // chốt lại video đang hiển thị theo vị trí cuộn thực tế khi cuộn dừng hẳn
            onMomentumScrollEnd={(e) => {
              const i = Math.round(e.nativeEvent.contentOffset.y / height);
              if (i >= 0 && i < videos.length) setActiveIndex(i);
            }}
            viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
            windowSize={3}
            initialNumToRender={2}
            maxToRenderPerBatch={2}
            // KHÔNG dùng removeClippedSubviews: tháo/gắn lại VideoView có thể làm player cũ tự phát lại (log: "chặn phát ngoài màn hình")
            removeClippedSubviews={false}
            contentInsetAdjustmentBehavior="never"
            ListEmptyComponent={ListEmptyComponent}
            contentContainerStyle={!videos.length && styles.emptyContainer}
          />
          </Animated.View>
        )}
        {commentsFor && height > 0 && (
          // chạm bất kỳ đâu ở vùng video phía trên (kể cả nền đen hai bên) → đóng bình luận
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đóng bình luận"
            onPress={closeComments}
            style={[styles.topArea, { height: height - geometry.panelHeight }]}
          />
        )}
        {commentsFor && height > 0 && (
          <CommentsPanel videoId={commentsFor} height={geometry.panelHeight} progress={progress} onClose={closeComments} />
        )}
        {fullscreenFor && fsComments && !portrait && (
          // cột bình luận khi xem ngang — ngoài FlatList để cuộn được
          <View style={[styles.fsComments, { width: landscapeCommentsWidth(windowW), paddingRight: insets.right }]}>
            <CommentsPanel videoId={fullscreenFor} height={0} variant="side" onClose={() => setFsComments(false)} />
          </View>
        )}
        {creatorId && height > 0 && focused && !fullscreenFor && (
          <CreatorPanel userId={creatorId} width={width} creatorX={creatorX} onSettle={settleCreator} />
        )}
      </View>
    </FeedContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  flex: { flex: 1 },
  fsComments: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: colors.border,
  },
  emptyContainer: { flexGrow: 1, justifyContent: 'center' },
  topArea: { position: 'absolute', top: 0, left: 0, right: 0 },
});
