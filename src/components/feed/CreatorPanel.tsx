import { useMemo } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ProfileView } from '@/components/profile/ProfileView';
import { Header, IconButton } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { colors } from '@/theme';

export type CreatorPanelProps = {
  userId: string;
  width: number;
  creatorX: SharedValue<number>;
  onSettle: (open: boolean) => void;
};

const START = 16;

/**
 * Trang nhà sáng tạo nằm sẵn bên phải feed, trượt vào/ra theo ngón tay (không chờ điều hướng).
 * Đóng: nút ← hoặc lướt sang phải (kéo theo tay).
 */
export function CreatorPanel({ userId, width, creatorX, onSettle }: CreatorPanelProps) {
  const user = useAppStore((s) => s.users[userId]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => g.dx > START && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderMove: (_, g) => {
          creatorX.value = Math.min(0, Math.max(-width, -width + g.dx));
        },
        onPanResponderRelease: (_, g) => onSettle(!(g.dx > width * 0.25 || g.vx > 0.5)),
        onPanResponderTerminate: (_, g) => onSettle(!(g.dx > width * 0.25 || g.vx > 0.5)),
      }),
    [creatorX, onSettle, width],
  );

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: width + creatorX.value }] }));

  if (!user) return null;
  return (
    <Animated.View {...pan.panHandlers} style={[styles.panel, { width }, style]}>
      <SafeAreaView edges={['top']} style={styles.flex}>
        <Header
          title={`@${user.username}`}
          left={<IconButton icon="chevron-back" label="Quay lại video" onPress={() => onSettle(false)} />}
          right={<IconButton icon="ellipsis-horizontal" label="Tùy chọn" />}
        />
        <View style={styles.flex}>
          <ProfileView userId={userId} />
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  panel: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: colors.bg },
});
