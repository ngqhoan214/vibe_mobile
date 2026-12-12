import { Ionicons } from '@expo/vector-icons';
import { useEvent } from 'expo';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { GestureResponderEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle } from 'react-native-reanimated';
import { Text } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { useVideoThumbnail } from '@/lib/useVideoThumbnail';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, radius, sizes, spacing } from '@/theme';
import { Video } from '@/types';
import { ActionRail } from './ActionRail';
import { useFeed } from './FeedContext';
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

function Player({ source, playing, onProgress }: { source: string | number; playing: boolean; onProgress: (p: number) => void }) {
  const player = useVideoPlayer(source, (p) => {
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
  const [playProgress, setProgress] = useState(0);
  const { commentsFor, closeComments, progress, geometry } = useFeed();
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
  const commentsOpen = active && commentsFor === video.id;

  /*
   * Mở bình luận: video co lên trên và bị CẮT 17% trên + 17% dưới (geometry.crop) để phần giữa to, rõ hơn.
   * - `clip`: khung nhìn (overflow hidden), co từ toàn màn hình về hình chữ nhật đã cắt.
   * - `media`: video thật, bù vị trí của clip để luôn ở toạ độ màn hình, rồi scale/translate.
   */
  const clipStyle = useAnimatedStyle(() => {
    const p = active ? progress.value : 0;
    return {
      top: geometry.clipTop * p,
      bottom: geometry.clipBottom * p,
      left: geometry.clipSide * p,
      right: geometry.clipSide * p,
      borderRadius: radius.lg * p,
    };
  }, [active, geometry]);

  const mediaStyle = useAnimatedStyle(() => {
    const p = active ? progress.value : 0;
    return {
      top: -geometry.clipTop * p,
      left: -geometry.clipSide * p,
      transform: [{ translateY: geometry.translateY * p }, { scale: 1 + (geometry.scale - 1) * p }],
    };
  }, [active, geometry]);

  const chromeStyle = useAnimatedStyle(() => ({ opacity: active ? 1 - progress.value : 1 }), [active]);
  const thumb = useVideoThumbnail(video);

  return (
    <View style={[styles.root, { height }]}>
      <Animated.View style={[styles.clip, clipStyle]}>
      <Animated.View style={[styles.media, { width: geometry.width, height }, mediaStyle]}>
        {thumb && <Image source={thumb} style={StyleSheet.absoluteFill} contentFit="cover" />}
        {near && <Player source={video.uri} playing={playing} onProgress={setProgress} />}

        <Animated.View style={[StyleSheet.absoluteFill, chromeStyle]} pointerEvents="none">
          <LinearGradient colors={gradients.videoTop} style={styles.topShade} />
          <LinearGradient colors={gradients.videoBottom} style={styles.bottomShade} />
        </Animated.View>

        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={commentsOpen ? closeComments : onTap}
          accessibilityLabel={commentsOpen ? 'Đóng bình luận' : 'Chạm để tạm dừng, chạm đúp để thích'}
        />

        {paused && active && (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.pauseIcon} pointerEvents="none">
            <Ionicons name="play" size={72} color={colors.textSecondary} />
          </Animated.View>
        )}

        {bursts.map((b) => (
          <HeartBurst key={b.id} burst={b} onDone={removeBurst} />
        ))}
      </Animated.View>
      </Animated.View>

      <Animated.View
        style={[styles.overlay, { paddingBottom: bottomInset + spacing.md }, chromeStyle]}
        pointerEvents={commentsOpen ? 'none' : 'box-none'}
      >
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
      </Animated.View>

      <Animated.View style={[styles.progressTrack, { bottom: bottomInset }, chromeStyle]} pointerEvents="none">
        <View style={[styles.progressFill, { width: `${Math.min(100, playProgress * 100)}%` }]} />
      </Animated.View>
    </View>
  );
}

export const VideoItem = memo(VideoItemBase);

const styles = StyleSheet.create({
  root: { width: '100%', backgroundColor: colors.bg, overflow: 'hidden' },
  clip: { position: 'absolute', overflow: 'hidden', backgroundColor: colors.bg },
  media: { position: 'absolute', backgroundColor: colors.bg },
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
