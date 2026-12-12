import { Ionicons } from '@expo/vector-icons';
import { useEvent, useEventListener } from 'expo';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CommentsPanel } from '@/components/comments/CommentsPanel';
import { ProgressScrubber } from '@/components/feed/ProgressScrubber';
import { EmptyState, GlassView, IconButton, Screen, Text } from '@/components/ui';
import { formatCount } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { claimPlayback, isPlaybackOwner, releasePlayback } from '@/lib/playback';
import { useAppStore } from '@/store/useAppStore';
import { useUIStore } from '@/store/useUIStore';
import { colors, motion, sizes, spacing } from '@/theme';

/**
 * Xem video NGANG toàn màn hình (xoay ngang điện thoại) — docs/design/03 mục C.
 * - Video "contain", không cắt.
 * - Nút bình luận ở góc dưới bên phải; bấm → chia màn hình 3 : 1 (video : bình luận).
 * - Chạm = dừng/phát; thanh dưới kéo để tua.
 */
export default function WatchScreen() {
  const { id, t } = useLocalSearchParams<{ id: string; t?: string }>();
  const video = useAppStore((s) => s.videos.find((v) => v.id === id));
  if (!video) {
    return (
      <Screen>
        <EmptyState icon="videocam-off-outline" title="Không tìm thấy video" />
      </Screen>
    );
  }
  return <Watch videoId={video.id} source={video.uri} comments={video.comments} start={Number(t) || 0} />;
}

function Watch({ videoId, source, comments, start }: { videoId: string; source: string | number; comments: number; start: number }) {
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  /** cột bình luận: ~38% bề ngang, tối thiểu 320pt để đọc/viết thoải mái */
  const commentsW = Math.min(screenW * 0.5, Math.max(320, screenW * 0.38)) + insets.right;
  const [paused, setPaused] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [videoWidth, setVideoWidth] = useState(0);
  /** true = lấp đầy (tràn 2 mép, cắt nhẹ trên/dưới) · false = vừa khung (đủ hình, có viền) */
  const [fill, setFill] = useState(true);
  const scrubbing = useRef(false);

  const player = useVideoPlayer(source, (p) => {
    p.loop = true;
    p.timeUpdateEventInterval = 0.25;
    p.currentTime = start;
  });
  const timeUpdate = useEvent(player, 'timeUpdate');
  const current = timeUpdate?.currentTime ?? start;

  /*
   * Nối tiếp thời gian dọc ↔ ngang (docs/design/03 mục C).
   * Vào: gán currentTime lúc tạo player có thể bị iOS bỏ qua khi video chưa tải xong
   * → tua lại một lần khi player sẵn sàng.
   * Ra: lưu giây đang xem để video ở feed phát tiếp từ đó.
   */
  const seeked = useRef(start <= 0);
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'readyToPlay' && !seeked.current) {
      seeked.current = true;
      if (Math.abs(player.currentTime - start) > 0.5) player.currentTime = start;
    }
  });
  const lastTime = useRef(start);
  lastTime.current = current;
  useEffect(
    () => () => {
      useUIStore.getState().setResume({ videoId, time: lastTime.current });
    },
    [videoId],
  );

  useEffect(() => {
    if (paused) {
      player.pause();
    } else {
      claimPlayback(player);
      player.muted = false;
      player.play();
    }
  }, [paused, player]);
  useEffect(() => () => releasePlayback(player), [player]);
  useEventListener(player, 'playingChange', ({ isPlaying }) => {
    if (isPlaying && !isPlaybackOwner(player)) player.pause();
  });

  const onSeek = useCallback((time: number) => {
    player.currentTime = time;
  }, [player]);
  const onScrubStart = useCallback(() => {
    scrubbing.current = true;
  }, []);
  const onScrubEnd = useCallback((time: number) => {
    player.currentTime = time;
    scrubbing.current = false;
  }, [player]);

  const toggleComments = () => {
    haptic.tap();
    setShowComments((v) => !v);
  };

  return (
    <View style={styles.root}>
      <View style={styles.video} onLayout={(e) => setVideoWidth(e.nativeEvent.layout.width)}>
        <VideoView player={player} style={StyleSheet.absoluteFill} contentFit={fill && !showComments ? 'cover' : 'contain'} nativeControls={false} />
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => !scrubbing.current && setPaused((p) => !p)}
          accessibilityLabel={paused ? 'Phát' : 'Tạm dừng'}
        />
        {paused && (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.center} pointerEvents="none">
            <Ionicons name="play" size={72} color={colors.textSecondary} />
          </Animated.View>
        )}

        <View style={[styles.back, { top: Math.max(insets.top, spacing.md), left: insets.left + spacing.md }]}>
          <IconButton icon="chevron-back" label="Thoát toàn màn hình" glass onPress={() => router.back()} />
        </View>
        {!showComments && (
          <View style={[styles.fitBtn, { top: Math.max(insets.top, spacing.md), right: insets.right + spacing.md }]}>
            <IconButton
              icon={fill ? 'contract' : 'expand'}
              label={fill ? 'Vừa khung' : 'Lấp đầy màn hình'}
              glass
              onPress={() => {
                haptic.select();
                setFill((v) => !v);
              }}
            />
          </View>
        )}

        {!showComments && (
          <Animated.View entering={FadeIn.duration(motion.fast)} style={[styles.commentBtnWrap, { bottom: spacing.xxl + insets.bottom, right: insets.right + spacing.lg }]}>
            <Pressable onPress={toggleComments} accessibilityRole="button" accessibilityLabel="Mở bình luận" style={({ pressed }) => pressed && styles.pressed}>
              <GlassView rounded="pill" style={styles.commentBtn}>
                <Ionicons name="chatbubble-ellipses" size={sizes.iconSm} color={colors.text} />
                <Text variant="caption" style={styles.bold}>
                  {formatCount(comments)}
                </Text>
              </GlassView>
            </Pressable>
          </Animated.View>
        )}

        {videoWidth > 0 && (
          <ProgressScrubber
            current={current}
            duration={player.duration}
            width={videoWidth}
            bottom={spacing.md + insets.bottom}
            paused={paused}
            onScrubStart={onScrubStart}
            onSeek={onSeek}
            onScrubEnd={onScrubEnd}
          />
        )}
      </View>

      {showComments && (
        <Animated.View entering={FadeIn.duration(motion.normal)} exiting={FadeOut.duration(motion.fast)} style={[styles.comments, { width: commentsW, paddingRight: insets.right }]}>
          <CommentsPanel videoId={videoId} height={0} variant="side" onClose={toggleComments} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', backgroundColor: colors.bg },
  video: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  comments: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  back: { position: 'absolute' },
  fitBtn: { position: 'absolute' },
  commentBtnWrap: { position: 'absolute' },
  commentBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  pressed: { opacity: 0.7 },
  bold: { fontWeight: '600' },
});
