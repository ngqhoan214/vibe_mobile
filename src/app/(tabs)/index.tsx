import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VideoFeed } from '@/components/feed/VideoFeed';
import { useTabBarSpace } from '@/components/navigation/GlassTabBar';
import { EmptyState, GlassView, IconButton, ScalePressable, Text } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { useAppStore } from '@/store/useAppStore';
import { useUIStore } from '@/store/useUIStore';
import { colors, motion, radius, spacing } from '@/theme';
import { Video } from '@/types';

type FeedTab = 'following' | 'foryou';
const TOAST_MS = 1500;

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
  const autoScroll = useAppStore((s) => s.autoScroll);
  const immersive = useUIStore((s) => s.immersive);

  // thông báo ngắn khi bật/tắt tự cuộn
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);
  const toggleAutoScroll = () => {
    const next = !autoScroll;
    useAppStore.getState().setAutoScroll(next);
    haptic.select();
    setToast(next ? 'Đã bật tự cuộn' : 'Đã tắt tự cuộn');
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  };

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

      <View style={[styles.top, { paddingTop: insets.top + spacing.xs }, immersive && styles.hidden]} pointerEvents={immersive ? 'none' : 'box-none'}>
        <View style={[styles.side, styles.left]}>
          <IconButton
            icon={autoScroll ? 'play-skip-forward-circle' : 'play-skip-forward-circle-outline'}
            label={autoScroll ? 'Tắt tự cuộn' : 'Bật tự cuộn'}
            color={autoScroll ? colors.accentAlt : colors.text}
            onPress={toggleAutoScroll}
          />
        </View>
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

      {toast && (
        <Animated.View
          key={toast}
          entering={FadeIn.duration(motion.fast)}
          exiting={FadeOut.duration(motion.fast)}
          style={[styles.toastWrap, { top: insets.top + 56 }]}
          pointerEvents="none"
        >
          <GlassView rounded="pill" style={styles.toast}>
            <Text variant="caption">{toast}</Text>
          </GlassView>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm },
  side: { width: 44, alignItems: 'flex-end' },
  left: { alignItems: 'flex-start' },
  hidden: { opacity: 0 },
  toastWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  toast: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  segment: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
  segItem: { alignItems: 'center', paddingVertical: spacing.sm, gap: spacing.xs },
  indicator: { width: 20, height: 3, borderRadius: radius.pill, backgroundColor: colors.transparent },
  indicatorActive: { backgroundColor: colors.text },
});
