import { Ionicons } from '@expo/vector-icons';
import { useEvent, useEventListener } from 'expo';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useVideoPlayer, VideoPlayer, VideoView } from 'expo-video';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassView, Text } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { claimPlayback, isPlaybackOwner, positionOf, releasePlayback, rememberPosition } from '@/lib/playback';
import { useVideoFrame } from '@/lib/useVideoThumbnail';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, motion, radius, sizes, spacing } from '@/theme';
import { Video } from '@/types';
import { ActionRail } from './ActionRail';
import { ROTATE_TIMING, useFeed } from './FeedContext';
import { FullscreenLayer } from './FullscreenLayer';
import { ProgressScrubber } from './ProgressScrubber';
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
/** kéo quá 25% bề rộng (hoặc vuốt nhanh) → mở hẳn trang nhà sáng tạo */
const SWIPE_OPEN_RATIO = 0.25;

type PlayerProps = {
  videoId: string;
  source: string | number;
  playing: boolean;
  /** 1 = bình thường, 2 = đang giữ để tua nhanh */
  rate: number;
  /** true → không lặp, hết video báo onEnded (tự cuộn) */
  autoAdvance: boolean;
  /** "contain" cho video ngang (không cắt), "cover" cho video dọc */
  fit: 'cover' | 'contain';
  onEnded: () => void;
  onTime: (current: number, duration: number) => void;
  onPlayer: (p: VideoPlayer | null) => void;
};

function Player({ videoId, source, playing, rate, autoAdvance, fit, onEnded, onTime, onPlayer }: PlayerProps) {
  const player = useVideoPlayer(source, (p) => {
    p.loop = !autoAdvance;
    p.muted = true; // player dựng sẵn (video kế bên) luôn câm cho tới khi được phép phát
    p.timeUpdateEventInterval = 0.25;
    p.currentTime = positionOf(videoId); // quay lại video đã xem dở → tiếp tục, không chiếu lại từ 0
  });
  const timeUpdate = useEvent(player, 'timeUpdate');
  const currentTime = timeUpdate?.currentTime ?? 0;

  // gán currentTime lúc video chưa tải xong có thể bị iOS bỏ qua → tua lại một lần khi sẵn sàng
  const resumed = useRef(false);
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status !== 'readyToPlay' || resumed.current) return;
    resumed.current = true;
    const want = positionOf(videoId);
    if (want > 0 && Math.abs(player.currentTime - want) > 0.5) player.currentTime = want;
  });
  useEffect(() => {
    if (currentTime > 0) rememberPosition(videoId, currentTime);
  }, [currentTime, videoId]);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const rateRef = useRef(rate);
  rateRef.current = rate;

  useEffect(() => {
    if (playing) {
      claimPlayback(player); // dừng mọi video khác đang phát
      player.muted = false;
      player.playbackRate = rateRef.current;
      player.play();
    } else {
      player.pause();
      player.muted = true;
    }
  }, [playing, player, videoId]);

  // chốt chặn: player không được phép mà vẫn phát → dừng ngay
  useEventListener(player, 'playingChange', ({ isPlaying }) => {
    if (isPlaying && (!playingRef.current || !isPlaybackOwner(player))) {
      if (__DEV__)
        console.warn(
          `[video] chặn phát ngoài màn hình: ${videoId} (được phép=${playingRef.current}, giữ quyền=${isPlaybackOwner(player)}, t=${player.currentTime.toFixed(1)}/${player.duration.toFixed(1)}, loop=${player.loop})`,
        );
      player.pause();
      player.muted = true;
    }
  });

  useEffect(() => () => releasePlayback(player), [player]);

  useEffect(() => {
    player.loop = !autoAdvance;
  }, [autoAdvance, player]);

  /*
   * NGUYÊN NHÂN GỐC lỗi "lẫn tiếng video khác" (log: chặn phát v2, t=0.0):
   * trên iOS, gán playbackRate ≠ 0 tương đương lệnh PHÁT. Trước đây mọi player dựng sẵn
   * đều gán playbackRate = 1 khi mount → tự phát. Chỉ đổi tốc độ khi player đang được phép phát.
   */
  useEffect(() => {
    if (playingRef.current) player.playbackRate = rate;
  }, [rate, player]);

  // chỉ video đang thực sự được phát (trên màn hình) mới được chuyển sang video kế
  useEventListener(player, 'playToEnd', () => {
    // không lặp → dừng hẳn ngay khi hết (log: v4 tự phát lại từ 0.0 sau khi hết, lúc đang cuộn sang video kế)
    rememberPosition(videoId, 0); // xem hết → lần sau xem lại từ đầu
    if (!player.loop) {
      player.pause();
      player.muted = true;
    }
    if (autoAdvance && playingRef.current) onEnded();
  });

  useEffect(() => {
    onTime(currentTime, player.duration);
  }, [currentTime, player, onTime]);

  // cho VideoItem điều khiển tua (seek)
  useEffect(() => {
    onPlayer(player);
    return () => onPlayer(null);
  }, [player, onPlayer]);

  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit={fit} nativeControls={false} />;
}

function VideoItemBase({ video, height, active, near, bottomInset, focused }: VideoItemProps) {
  const liked = useAppStore((s) => !!s.liked[video.id]);
  const [paused, setPaused] = useState(false);
  const [time, setTime] = useState({ current: 0, duration: 0 });
  const onTime = useCallback((current: number, duration: number) => setTime({ current, duration }), []);
  const { commentsFor, openComments, closeComments, progress, geometry, onVideoEnded, creatorX, settleCreator, fullscreenFor, setFullscreen } = useFeed();
  const author = useAppStore((s) => s.users[video.userId]);

  // ---- Tua bằng thanh tiến trình (docs/design/03 mục B) ----
  const playerRef = useRef<VideoPlayer | null>(null);
  const onPlayer = useCallback((p: VideoPlayer | null) => {
    playerRef.current = p;
  }, []);
  const [scrubbing, setScrubbing] = useState(false);
  const scrubbingRef = useRef(false);
  const onScrubStart = useCallback(() => {
    scrubbingRef.current = true;
    setScrubbing(true);
  }, []);
  const onSeek = useCallback((t: number) => {
    if (playerRef.current) playerRef.current.currentTime = t;
  }, []);
  const onScrubEnd = useCallback((t: number) => {
    if (playerRef.current) playerRef.current.currentTime = t;
    setTime((s) => ({ ...s, current: t }));
    scrubbingRef.current = false;
    setScrubbing(false);
  }, []);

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
   * Lướt trái → trang nhà sáng tạo trượt vào THEO NGÓN TAY (docs/design/03 mục A).
   * Trang đã dựng sẵn ở VideoFeed; ở đây chỉ cập nhật creatorX mỗi frame → mượt, không chờ điều hướng.
   * Không bắt cử chỉ khi đang kéo thanh tua.
   */
  const swipe = useMemo(() => {
    const W = geometry.width;
    const isHorizontal = (dx: number, dy: number) => !scrubbingRef.current && dx < -SWIPE_START && Math.abs(dx) > Math.abs(dy) * 2;
    const end = (dx: number, vx: number) => {
      const open = dx < -W * SWIPE_OPEN_RATIO || vx < -0.5;
      if (open) haptic.tap();
      settleCreator(open);
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => isHorizontal(g.dx, g.dy),
      onPanResponderMove: (_, g) => {
        creatorX.value = Math.max(-W, Math.min(0, g.dx));
      },
      onPanResponderRelease: (_, g) => end(g.dx, g.vx),
      onPanResponderTerminate: (_, g) => end(g.dx, g.vx),
    });
  }, [geometry.width, creatorX, settleCreator]);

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
  const fullscreen = active && fullscreenFor === video.id;
  // tự cuộn: tắt khi đang đọc bình luận / xem toàn màn hình
  const autoAdvance = autoScroll && !commentsOpen && !fullscreen;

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
  const { source: thumb, aspect, landscape } = useVideoFrame(video);

  /*
   * Video NGANG (docs/design/03 mục C): hiển thị "contain" — không cắt.
   * Khi mở bình luận: không cắt 17% mà thu cả khung video vừa vùng trống phía trên.
   */
  const fit = landscape ? 'contain' : 'cover';
  const shape = useMemo(() => {
    if (!landscape) return { scale: geometry.scale, side: geometry.clipSide };
    const avail = height - geometry.clipTop - geometry.clipBottom;
    const videoH = geometry.width / aspect;
    const scale = Math.min(1, avail / videoH);
    return { scale, side: (geometry.width - geometry.width * scale) / 2 };
  }, [landscape, aspect, geometry, height]);

  /*
   * TOÀN MÀN HÌNH NGANG (docs/design/03 mục C) — không xoay cửa sổ, không đổi màn:
   * chính khung video XOAY 90° và PHÓNG TO liền một chuyển động (ROTATE_TIMING), thu nhỏ thì ngược lại.
   * Video (contain) trong khung W×H rộng W, cao W/aspect; sau khi xoay + phóng s:
   *   dọc màn hình = W·s ≤ H, ngang màn hình = (W/aspect)·s ≤ W  →  s = min(H/W, aspect).
   * Mở bình luận khi ngang: cột bình luận nằm "bên phải" hệ ngang = phía dưới màn hình thật
   * → video thu vào phần còn lại (H − cột) và dời lên nửa bề rộng cột.
   */
  const insets = useSafeAreaInsets();
  const fs = useSharedValue(0);
  const fsc = useSharedValue(0);
  const [layerOn, setLayerOn] = useState(false);
  const [fsComments, setFsComments] = useState(false);
  const commentsW = Math.min(height * 0.5, Math.max(320, height * 0.38)) + insets.bottom;
  const full = useMemo(() => {
    const W = geometry.width;
    const s = Math.min(height / W, aspect);
    const sC = Math.min((height - commentsW) / W, aspect);
    return { s, sC, ty: -commentsW / 2 };
  }, [geometry.width, height, aspect, commentsW]);

  useEffect(() => {
    if (fullscreen) {
      setLayerOn(true);
      fs.value = withTiming(1, ROTATE_TIMING);
    } else {
      setFsComments(false);
      fsc.value = withTiming(0, ROTATE_TIMING);
      fs.value = withTiming(0, ROTATE_TIMING, (done) => {
        if (done) runOnJS(setLayerOn)(false);
      });
    }
  }, [fullscreen, fs, fsc]);
  useEffect(() => {
    fsc.value = withTiming(fsComments ? 1 : 0, ROTATE_TIMING);
  }, [fsComments, fsc]);

  const enterFullscreen = () => {
    haptic.tap();
    setFullscreen(video.id);
  };
  const exitFullscreen = useCallback(() => {
    haptic.tap();
    setFullscreen(null);
  }, [setFullscreen]);
  // viết bình luận: thoát ngang (bàn phím chỉ đúng chiều khi dọc) rồi mở bình luận dọc
  const composeFromFullscreen = useCallback(() => {
    setFullscreen(null);
    setTimeout(() => openComments(video.id), ROTATE_TIMING.duration);
  }, [setFullscreen, openComments, video.id]);

  const clipStyle = useAnimatedStyle(() => {
    const p = active ? progress.value : 0;
    return {
      top: geometry.clipTop * p,
      bottom: geometry.clipBottom * p,
      left: shape.side * p,
      right: shape.side * p,
      borderRadius: radius.lg * p,
    };
  }, [active, geometry, shape]);

  const mediaStyle = useAnimatedStyle(() => {
    const p = active ? progress.value : 0;
    const f = fs.value;
    const fullScale = full.s + (full.sC - full.s) * fsc.value;
    return {
      top: -geometry.clipTop * p,
      left: -shape.side * p,
      transform: [
        { translateY: geometry.translateY * p + full.ty * fsc.value * f },
        { rotate: `${90 * f}deg` },
        { scale: (1 + (shape.scale - 1) * p) * (1 + (fullScale - 1) * f) },
      ],
    };
  }, [active, geometry, shape, full]);

  // chữ, nút, bóng mờ: ẩn khi mở bình luận hoặc khi xoay sang toàn màn hình
  const chromeStyle = useAnimatedStyle(() => ({ opacity: (active ? 1 - progress.value : 1) * (1 - fs.value) }), [active]);
  /** vị trí đáy khung video ngang (để đặt nút Toàn màn hình ngay dưới) */
  const landscapeBottom = landscape ? height / 2 + geometry.width / aspect / 2 : 0;

  return (
    <Animated.View {...(commentsOpen || layerOn ? {} : swipe.panHandlers)} style={[styles.root, { height }]}>
      <Animated.View style={[styles.clip, clipStyle]}>
      <Animated.View style={[styles.media, { width: geometry.width, height }, mediaStyle]}>
        {thumb && <Image source={thumb} style={StyleSheet.absoluteFill} contentFit={fit} />}
        {near && (
          <Player
            videoId={video.id}
            source={video.uri}
            playing={playing}
            rate={boosting ? 2 : 1}
            autoAdvance={autoAdvance}
            fit={fit}
            onEnded={onVideoEnded}
            onTime={onTime}
            onPlayer={onPlayer}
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

        {paused && active && !boosting && !layerOn && (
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

      {landscape && !commentsOpen && !boosting && !scrubbing && !layerOn && (
        <Animated.View style={[styles.fullWrap, { top: landscapeBottom + spacing.md }, chromeStyle]} pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Xem toàn màn hình ngang"
            onPress={enterFullscreen}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <GlassView rounded="pill" style={styles.fullBtn}>
              <Ionicons name="expand" size={sizes.iconSm - 2} color={colors.text} />
              <Text variant="caption" style={styles.bold}>
                Toàn màn hình
              </Text>
            </GlassView>
          </Pressable>
        </Animated.View>
      )}

      <Animated.View
        style={[styles.overlay, { paddingBottom: bottomInset + (paused && active && !boosting ? spacing.xxl * 2 : spacing.xxl) }, chromeStyle, (boosting || scrubbing) && styles.hidden]}
        pointerEvents={commentsOpen || boosting || scrubbing || layerOn ? 'none' : 'box-none'}
      >
        <View style={styles.meta} pointerEvents="box-none">
          <Pressable onPress={() => settleCreator(true)} accessibilityRole="link" style={styles.authorRow}>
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

      {active && !commentsOpen && !layerOn && (
        <Animated.View style={[StyleSheet.absoluteFill, chromeStyle]} pointerEvents="box-none">
          <ProgressScrubber
            current={time.current}
            duration={time.duration}
            width={geometry.width}
            bottom={bottomInset}
            paused={paused && !boosting}
            onScrubStart={onScrubStart}
            onSeek={onSeek}
            onScrubEnd={onScrubEnd}
          />
        </Animated.View>
      )}

      {layerOn && (
        <FullscreenLayer
          width={height}
          height={geometry.width}
          // hệ ngang (xoay 90° theo chiều kim đồng hồ): trái = đỉnh màn hình (Dynamic Island), phải = đáy (home indicator)
          insets={{ left: insets.top, right: insets.bottom, top: insets.right, bottom: insets.left }}
          progress={fs}
          videoId={video.id}
          commentCount={video.comments}
          paused={paused}
          onTogglePause={() => setPaused((v) => !v)}
          onExit={exitFullscreen}
          current={time.current}
          duration={time.duration}
          onScrubStart={onScrubStart}
          onSeek={onSeek}
          onScrubEnd={onScrubEnd}
          commentsOpen={fsComments}
          commentsWidth={commentsW}
          onToggleComments={() => {
            haptic.tap();
            setFsComments((v) => !v);
          }}
          onCompose={composeFromFullscreen}
        />
      )}
    </Animated.View>
  );
}

export const VideoItem = memo(VideoItemBase);

const styles = StyleSheet.create({
  root: { width: '100%', backgroundColor: colors.bg, overflow: 'hidden' },
  clip: { position: 'absolute', overflow: 'hidden', backgroundColor: colors.bg },
  hidden: { opacity: 0 },
  pressed: { opacity: 0.7 },
  bold: { fontWeight: '600' },
  fullWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  fullBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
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
