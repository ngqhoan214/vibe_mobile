import { Ionicons } from '@expo/vector-icons';
import { useEvent } from 'expo';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { GestureResponderEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Text } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, radius, sizes, spacing } from '@/theme';
import { Video } from '@/types';
import { ActionRail } from './ActionRail';
import { Burst, HeartBurst } from './HeartBurst';

export type VideoItemProps = {
  video: Video;
  height: number;
  /** đang hiển thị trên màn hình */
  active: boolean;
  /** gần video đang hiển thị (tạo player sẵn) */
  near: boolean;
  /** khoảng trống phía dưới (tab bar) */
  bottomInset: number;
  /** màn hình chứa feed đang được focus */
  focused: boolean;
};

const DOUBLE_TAP_MS = 280;

function Player({ uri, playing, onProgress }: { uri: string; playing: boolean; onProgress: (p: number) => void }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.timeUpdateEventInterval = 0.25;
  });
  const timeUpdate = useEvent(player, 'timeUpdate');
  const currentTime = timeUpdate?.currentTime ?? 0;

  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [playing, player]);

  useEffect(() => {
    if (player.duration > 0) onProgress(currentTime / player.duration);
  }, [currentTime, player, onProgress]);

  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />;
}

function VideoItemBase({ video, height, active, near, bottomInset, focused }: VideoItemProps) {
  const author = useAppStore((s) => s.users[video.userId]);
  const liked = useAppStore((s) => !!s.liked[video.id]);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const lastTap = useRef(0);
  const singleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // bỏ trạng thái tạm dừng khi lướt sang video khác
  useEffect(() => {
    if (!active) setPaused(false);
  }, [active]);

  useEffect(() => () => {
    if (singleTimer.current) clearTimeout(singleTimer.current);
  }, []);

  const onTap = (e: GestureResponderEvent) => {
    const now = Date.now();
    const { locationX: x, locationY: y } = e.nativeEvent;
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      if (singleTimer.current) clearTimeout(singleTimer.current);
      setBursts((b) => [...b, { id: now, x, y }]);
      haptic.press();
      if (!liked) useAppStore.getState().toggleLike(video.id);
      lastTap.current = 0;
      return;
    }
    lastTap.current = now;
    singleTimer.current = setTimeout(() => setPaused((p) => !p), DOUBLE_TAP_MS);
  };

  const removeBurst = useCallback((id: number) => setBursts((b) => b.filter((x) => x.id !== id)), []);
  const playing = active && focused && !paused;

  return (
    <View style={[styles.root, { height }]}>
      {!!video.thumbnail && <Image source={{ uri: video.thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" />}
      {near && <Player uri={video.uri} playing={playing} onProgress={setProgress} />}

      <LinearGradient colors={gradients.videoTop} style={styles.topShade} pointerEvents="none" />
      <LinearGradient colors={gradients.videoBottom} style={styles.bottomShade} pointerEvents="none" />

      <Pressable style={StyleSheet.absoluteFill} onPress={onTap} accessibilityLabel="Chạm để tạm dừng, chạm đúp để thích" />

      {paused && active && (
        <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.pauseIcon} pointerEvents="none">
          <Ionicons name="play" size={72} color={colors.textSecondary} />
        </Animated.View>
      )}

      {bursts.map((b) => (
        <HeartBurst key={b.id} burst={b} onDone={removeBurst} />
      ))}

      <View style={[styles.overlay, { paddingBottom: bottomInset + spacing.md }]} pointerEvents="box-none">
        <View style={styles.meta} pointerEvents="box-none">
          <Pressable onPress={() => router.push(`/user/${author.id}`)} accessibilityRole="link" style={styles.authorRow}>
            <Text variant="headline" overlay>
              @{author.username}
            </Text>
            {author.verified && <Ionicons name="checkmark-circle" size={sizes.iconSm - 2} color={colors.accentAlt} />}
          </Pressable>
          {(!!video.caption || video.hashtags.length > 0) && (
            <Text variant="body" overlay numberOfLines={3}>
              {video.caption}{' '}
              {video.hashtags.map((t) => (
                <Text key={t} variant="bodyStrong" overlay>
                  #{t}{' '}
                </Text>
              ))}
            </Text>
          )}
          <View style={styles.sound}>
            <Ionicons name="musical-notes" size={sizes.iconSm - 4} color={colors.text} />
            <Text variant="caption" overlay numberOfLines={1} style={styles.soundText}>
              {video.sound}
            </Text>
          </View>
        </View>
        <ActionRail video={video} />
      </View>

      <View style={[styles.progressTrack, { bottom: bottomInset }]} pointerEvents="none">
        <View style={[styles.progressFill, { width: `${Math.min(100, progress * 100)}%` }]} />
      </View>
    </View>
  );
}

export const VideoItem = memo(VideoItemBase);

const styles = StyleSheet.create({
  root: { width: '100%', backgroundColor: colors.bg, overflow: 'hidden' },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 160 },
  bottomShade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '45%' },
  pauseIcon: { ...StyleSheet.absoluteFill,alignItems: 'center', justifyContent: 'center' },
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    // cột hành động sát mép phải; chú thích bên trái giữ lề chuẩn
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    gap: spacing.sm,
  },
  meta: { flex: 1, gap: spacing.xs },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start' },
  sound: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.pill,
    backgroundColor: colors.scrim,
    maxWidth: '85%',
  },
  soundText: { flexShrink: 1 },
  progressTrack: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: colors.border },
  progressFill: { height: '100%', backgroundColor: colors.text },
});
