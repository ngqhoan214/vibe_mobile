import { useCallback, useRef, useState } from 'react';
import { FlatList, FlatListProps, LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { colors } from '@/theme';
import { Video } from '@/types';
import { VideoItem } from './VideoItem';

export type VideoFeedProps = {
  videos: Video[];
  bottomInset: number;
  /** màn hình chứa feed đang được focus (dừng video khi rời màn hình) */
  focused: boolean;
  initialIndex?: number;
  ListEmptyComponent?: React.ReactElement;
};

/** Danh sách video dọc, snap từng màn hình, chỉ phát video đang hiển thị. */
export function VideoFeed({ videos, bottomInset, focused, initialIndex = 0, ListEmptyComponent }: VideoFeedProps) {
  const [height, setHeight] = useState(0);
  const [activeIndex, setActiveIndex] = useState(initialIndex);

  const onViewable = useRef<NonNullable<FlatListProps<Video>['onViewableItemsChanged']>>(({ viewableItems }) => {
    const first = viewableItems.find((v) => v.isViewable);
    if (first?.index != null) setActiveIndex(first.index);
  }).current;

  const onLayout = (e: LayoutChangeEvent) => setHeight(Math.round(e.nativeEvent.layout.height));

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
    <View style={styles.root} onLayout={onLayout}>
      {height > 0 && (
        <FlatList
          data={videos}
          keyExtractor={(v) => v.id}
          renderItem={renderItem}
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  emptyContainer: { flexGrow: 1, justifyContent: 'center' },
});
