import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { CommentsPanel } from '@/components/comments/CommentsPanel';
import { GlassView, IconButton, Text } from '@/components/ui';
import { formatCount } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { colors, motion, sizes, spacing } from '@/theme';
import { ProgressScrubber } from './ProgressScrubber';

/** điều khiển tự ẩn sau khoảng này khi đang phát */
const CONTROLS_HIDE_MS = 3000;

export type LandscapeInsets = { left: number; right: number; top: number; bottom: number };

export type FullscreenLayerProps = {
  /** kích thước theo hệ toạ độ NGANG (rộng = chiều cao màn hình, cao = bề ngang màn hình) */
  width: number;
  height: number;
  /** vùng an toàn đã quy đổi sang hệ ngang */
  insets: LandscapeInsets;
  /** 0 → 1: tiến trình xoay; lớp mờ theo để không có gì "nhảy" ra trước video */
  progress: SharedValue<number>;
  videoId: string;
  commentCount: number;
  paused: boolean;
  onTogglePause: () => void;
  onExit: () => void;
  current: number;
  duration: number;
  onScrubStart: () => void;
  onSeek: (t: number) => void;
  onScrubEnd: (t: number) => void;
  commentsOpen: boolean;
  commentsWidth: number;
  onToggleComments: () => void;
  onCompose: () => void;
};

/**
 * Lớp điều khiển toàn màn hình ngang (docs/design/03 mục C).
 * Khung video thật được xoay/phóng to ở VideoItem; lớp này nằm đè lên, xoay 90° cùng chiều,
 * trong suốt ở vùng video. Mặc định CHỈ có video — chạm để hiện điều khiển, tự ẩn sau 3 giây.
 */
export function FullscreenLayer(props: FullscreenLayerProps) {
  const { width, height, insets, progress, paused, commentsOpen, commentsWidth } = props;
  const [controls, setControls] = useState(false);
  const scrubbing = useRef(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => !scrubbing.current && setControls(false), CONTROLS_HIDE_MS);
  }, []);
  useEffect(() => {
    if (controls && !paused) scheduleHide();
    else if (hideTimer.current) clearTimeout(hideTimer.current);
  }, [controls, paused, scheduleHide]);
  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  const onScrubStart = useCallback(() => {
    scrubbing.current = true;
    if (hideTimer.current) clearTimeout(hideTimer.current);
    props.onScrubStart();
  }, [props]);
  const onScrubEnd = useCallback(
    (t: number) => {
      scrubbing.current = false;
      props.onScrubEnd(t);
      scheduleHide();
    },
    [props, scheduleHide],
  );

  const show = controls || paused;
  const fade = useAnimatedStyle(() => ({ opacity: progress.value }));

  return (
    <Animated.View
      style={[
        styles.layer,
        {
          width,
          height,
          // xoay quanh tâm màn hình: đặt khung ngang vào giữa rồi xoay 90°
          left: (height - width) / 2,
          top: (width - height) / 2,
        },
        fade,
      ]}
    >
      <View style={styles.video}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => !scrubbing.current && setControls((v) => !v)}
          accessibilityLabel={show ? 'Ẩn điều khiển' : 'Hiện điều khiển'}
        />

        {show && (
          <Animated.View entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(motion.normal)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <View style={styles.dim} pointerEvents="none" />

            <View style={styles.center} pointerEvents="box-none">
              <Pressable
                onPress={() => {
                  haptic.tap();
                  props.onTogglePause();
                }}
                accessibilityRole="button"
                accessibilityLabel={paused ? 'Phát' : 'Tạm dừng'}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <GlassView rounded="pill" style={styles.playBtn}>
                  <Ionicons name={paused ? 'play' : 'pause'} size={sizes.iconLg} color={colors.text} />
                </GlassView>
              </Pressable>
            </View>

            <View style={[styles.abs, { top: insets.top + spacing.md, left: insets.left + spacing.md }]}>
              <IconButton icon="chevron-back" label="Thoát toàn màn hình" glass onPress={props.onExit} />
            </View>

            {!commentsOpen && (
              <View style={[styles.abs, { bottom: insets.bottom + spacing.xxl, right: insets.right + spacing.lg }]}>
                <Pressable
                  onPress={props.onToggleComments}
                  accessibilityRole="button"
                  accessibilityLabel="Mở bình luận"
                  style={({ pressed }) => pressed && styles.pressed}
                >
                  <GlassView rounded="pill" style={styles.pill}>
                    <Ionicons name="chatbubble-ellipses" size={sizes.iconSm} color={colors.text} />
                    <Text variant="caption" style={styles.bold}>
                      {formatCount(props.commentCount)}
                    </Text>
                  </GlassView>
                </Pressable>
              </View>
            )}

            <ProgressScrubber
              current={props.current}
              duration={props.duration}
              width={width - (commentsOpen ? commentsWidth : 0)}
              bottom={insets.bottom + spacing.md}
              paused
              axis="y"
              onScrubStart={onScrubStart}
              onSeek={props.onSeek}
              onScrubEnd={onScrubEnd}
            />
          </Animated.View>
        )}
      </View>

      {commentsOpen && (
        <Animated.View
          entering={FadeIn.duration(motion.normal)}
          exiting={FadeOut.duration(motion.fast)}
          style={[styles.comments, { width: commentsWidth, paddingRight: insets.right, paddingTop: insets.top }]}
        >
          <CommentsPanel videoId={props.videoId} height={0} variant="side" onClose={props.onToggleComments} onCompose={props.onCompose} />
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', flexDirection: 'row', transform: [{ rotate: '90deg' }] },
  video: { flex: 1 },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  abs: { position: 'absolute' },
  playBtn: { width: sizes.hitSlop + spacing.xl, height: sizes.hitSlop + spacing.xl, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  comments: { backgroundColor: colors.surface, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border },
  pressed: { opacity: 0.7 },
  bold: { fontWeight: '600' },
});
