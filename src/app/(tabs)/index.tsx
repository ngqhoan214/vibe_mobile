import { useIsFocused } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VideoFeed } from '@/components/feed/VideoFeed';
import { useTabBarSpace } from '@/components/navigation/GlassTabBar';
import { EmptyState, IconButton, ScalePressable, Text } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing } from '@/theme';
import { router } from 'expo-router';
import { Video } from '@/types';

type FeedTab = 'following' | 'foryou';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const bottom = useTabBarSpace();
  const [tab, setTab] = useState<FeedTab>('foryou');
  // video đang xem → làm "hạt giống" cho tìm kiếm theo ngữ cảnh
  const activeId = useRef<string | undefined>(undefined);
  const onActiveChange = useCallback((v: Video | undefined) => {
    activeId.current = v?.id;
  }, []);
  const videos = useAppStore((s) => s.videos);
  const following = useAppStore((s) => s.following);

  const data = useMemo(() => (tab === 'foryou' ? videos : videos.filter((v) => following[v.userId])), [tab, videos, following]);

  return (
    <View style={styles.root}>
      <VideoFeed
        key={tab}
        videos={data}
        focused={focused}
        bottomInset={bottom}
        onActiveChange={onActiveChange}
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title="Chưa theo dõi ai"
            message="Theo dõi nhà sáng tạo để xem video của họ tại đây."
            actionLabel="Xem Dành cho bạn"
            onAction={() => setTab('foryou')}
          />
        }
      />

      <View style={[styles.top, { paddingTop: insets.top + spacing.xs }]} pointerEvents="box-none">
        <View style={styles.side} />
        <View style={styles.segment}>
          {(
            [
              ['following', 'Đang theo dõi'],
              ['foryou', 'Dành cho bạn'],
            ] as const
          ).map(([key, label]) => {
            const active = tab === key;
            return (
              <ScalePressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  haptic.select();
                  setTab(key);
                }}
                style={styles.segItem}
              >
                <Text variant="bodyStrong" tone={active ? 'primary' : 'secondary'} overlay>
                  {label}
                </Text>
                <View style={[styles.indicator, active && styles.indicatorActive]} />
              </ScalePressable>
            );
          })}
        </View>
        <View style={styles.side}>
          <IconButton
            icon="search"
            label="Tìm kiếm video tương tự"
            onPress={() => router.push({ pathname: '/search', params: activeId.current ? { seed: activeId.current } : {} })}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm },
  side: { width: 44, alignItems: 'flex-end' },
  segment: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
  segItem: { alignItems: 'center', paddingVertical: spacing.sm, gap: spacing.xs },
  indicator: { width: 20, height: 3, borderRadius: radius.pill, backgroundColor: colors.transparent },
  indicatorActive: { backgroundColor: colors.text },
});
