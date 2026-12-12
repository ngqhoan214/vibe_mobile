import { Ionicons } from '@expo/vector-icons';
import { useEvent, useEventListener } from 'expo';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GlassView, Text } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { claimPlayback, isPlaybackOwner, releasePlayback } from '@/lib/playback';
import { useVideoThumbnail } from '@/lib/useVideoThumbnail';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, motion, radius, sizes, spacing } from '@/theme';
import { Video } from '@/types';
import { ActionRail } from './ActionRail';
import { SHEET_TIMING, useFeed } from './FeedContext';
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
const LONG_PRESS_MS = 300;
/** lướt ngang: bắt đầu nhận cử chỉ / ngưỡng mở trang cá nhân (pt) */
const SWIPE_START = 16;
const SWIPE_OPEN = 70;

type PlayerProps = {
  videoId: string;
  source: string | number;
  playing: boolean;
  /** 1 = bình thường, 2 = đang giữ để tua nhanh */
  rate: number;
  /** true → không lặp, hết video báo onEnded (tự cuộn) */
  autoAdvance: boolean;
  onEnded: () => void;
  onProgress: (p: number) => void;
};

function Player({ videoId, source, playing, rate, autoAdvance, onEnded, onProgress }: PlayerProps) {
  const player = useVideoPlayer(source, (p) => {
    p.loop = !autoAdvance;
    p.muted = true; // player dựng sẵn (video kế bên) luôn câm cho tới khi được phép phát
    p.timeUpdateEventInterval = 0.25;
  });
  const timeUpdate = useEvent(player, 'timeUpdate');
  const currentTime = timeUpdate?.currentTime ?? 0;
  const playingRef = useRef(playing);
  playingRef.current = playing;

  useEffect(() => {
    if (playing) {
      claimPlayback(player); // dừng mọi video khác đang phát
      player.muted = false;
      player.play();
    } else {
      player.pause();
      player.muted = true;
    }
  }, [playing, player]);

  // chốt chặn: player không được phép mà vẫn phát → dừng ngay
  useEventListener(player, 'playingChange', ({ isPlaying }) => {
    if (isPlaying && (!playingRef.current || !isPlaybackOwner(player))) {
      if (__DEV__) console.warn(`[video] chặn phát ngoài màn hình: ${videoId}`);
      player.pause();
      player.muted = true;
    }
  });

  useEffect(() => () => releasePlayback(player), [player]);

  useEffect(() => {
    player.loop = !autoAdvance;
  }, [autoAdvance, player]);

  useEffect(() => {
    player.playbackRate = rate;
  }, [rate, player]);

  // chỉ video đang thực sự được phát (trên màn hình) mới được chuyển sang video kế
  useEventListener(player, 'playToEnd', () => {
    if (autoAdvance && playingRef.current) onEnded();
  });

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
  const { commentsFor, closeComments, progress, geometry, onVideoEnded } = useFeed();
  const autoScroll = useAppStore((s) => s.autoScroll);
  const [bursts, setBursts] = useState<Burst[]>([]);
  /** đang giữ nửa phải → phát 2x (docs/design/02 mục C) */
  const [boosting, setBoosting] = useState(false);
  const lastTap = useRef(0);
  const singleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // bỏ trạng thái tạm dừng / 2x khi lướt sang video khác
  useEffect(() => {
    if (!active) {
      setPaused(false);
      setBoosting(false);
    }
  }, [active]);

  /*
   * Lướt ngang sang trái (kéo nội dung sang trái, trang cá nhân "đi vào" từ bên phải)
   * → mở trang cá nhân nhà sáng tạo (docs/design/02 mục D).
   * Chỉ bắt cử chỉ ngang rõ ràng → không ảnh hưởng cuộn dọc của feed.
   */
  const swipeX = useSharedValue(0);
  const openAuthor = useCallback(() => router.push(`/user/${video.userId}`), [video.userId]);
  const swipe = useMemo(() => {
    const isHorizontal = (dx: number, dy: number) => dx < -SWIPE_START && Math.abs(dx) > Math.abs(dy) * 2;
    const end = (dx: number, vx: number) => {
      if (dx < -SWIPE_OPEN || vx < -0.6) {
        haptic.tap();
        openAuthor();
      }
      swipeX.value = withTiming(0, SHEET_TIMING);
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => isHorizontal(g.dx, g.dy),
      onPanResponderMove: (_, g) => {
        swipeX.value = Math.min(0, g.dx) * 0.35; // nhích theo tay để báo hiệu
      },
      onPanResponderRelease: (_, g) => end(g.dx, g.vx),
      onPanResponderTerminate: (_, g) => end(g.dx, g.vx),
    });
  }, [openAuthor, swipeX]);
  const swipeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: swipeX.value }] }));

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
  const commentsOpen = active && commentsFor === video.id;
  // đang giữ 2x thì phát kể cả khi đã tạm dừng; thả tay trở lại trạng thái cũ
  const playing = active && focused && (!paused || boosting);
  // tự cuộn: tắt khi đang đọc bình luận
  const autoAdvance = autoScroll && !commentsOpen;

  const onLongPress = (e: GestureResponderEvent) => {
    lastTap.current = 0;
    if (singleTimer.current) clearTimeout(singleTimer.current);
    if (e.nativeEvent.locationX > geometry.width * 0.5) {
      haptic.press();
      setBoosting(true);
    }
  };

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
    <Animated.View
      {...(commentsOpen ? {} : swipe.panHandlers)}
      style={[styles.root, { height }, swipeStyle]}
    >
      <Animated.View style={[styles.clip, clipStyle]}>
      <Animated.View style={[styles.media, { width: geometry.width, height }, mediaStyle]}>
        {thumb && <Image source={thumb} style={StyleSheet.absoluteFill} contentFit="cover" />}
        {near && (
          <Player
            videoId={video.id}
            source={video.uri}
            playing={playing}
            rate={boosting ? 2 : 1}
            autoAdvance={autoAdvance}
            onEnded={onVideoEnded}
            onProgress={setProgress}
          />
        )}

        <Animated.View style={[StyleSheet.absoluteFill, chromeStyle]} pointerEvents="none">
          <LinearGradient colors={gradients.videoTop} style={styles.topShade} />
          <LinearGradient colors={gradients.videoBottom} style={styles.bottomShade} />
        </Animated.View>

        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={commentsOpen ? closeComments : onTap}
          onLongPress={commentsOpen ? undefined : onLongPress}
          delayLongPress={LONG_PRESS_MS}
          onPressOut={() => boosting && setBoosting(false)}
          accessibilityLabel={
            commentsOpen ? 'Đóng bình luận' : 'Chạm để tạm dừng, chạm đúp để thích, giữ nửa phải để xem 2x, lướt trái để xem trang cá nhân'
          }
        />

        {paused && active && !boosting && (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.pauseIcon} pointerEvents="none">
            <Ionicons name="play" size={72} color={colors.textSecondary} />
          </Animated.View>
        )}

        {bursts.map((b) => (
          <HeartBurst key={b.id} burst={b} onDone={removeBurst} />
        ))}
      </Animated.View>
      </Animated.View>

      {boosting && (
        <Animated.View entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(motion.fast)} style={[styles.boostWrap, { top: geometry.clipTop + spacing.xxxl }]} pointerEvents="none">
          <GlassView rounded="pill" style={styles.boost}>
            <Text variant="bodyStrong">2x</Text>
            <Ionicons name="play-forward" size={sizes.iconSm} color={colors.text} />
          </GlassView>
        </Animated.View>
      )}

      <Animated.View
        style={[styles.overlay, { paddingBottom: bottomInset + spacing.md }, chromeStyle, boosting && styles.hidden]}
        pointerEvents={commentsOpen || boosting ? 'none' : 'box-none'}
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
    </Animated.View>
  );
}

export const VideoItem = memo(VideoItemBase);

const styles = StyleSheet.create({
  root: { width: '100%', backgroundColor: colors.bg, overflow: 'hidden' },
  clip: { position: 'absolute', overflow: 'hidden', backgroundColor: colors.bg },
  hidden: { opacity: 0 },
  boostWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  boost: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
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
