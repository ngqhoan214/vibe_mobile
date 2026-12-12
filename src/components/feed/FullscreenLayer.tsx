import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CommentsPanel } from '@/components/comments/CommentsPanel';
import { Avatar, GlassView, IconButton, Text } from '@/components/ui';
import { formatCount } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { likeCount, saveCount, useAppStore } from '@/store/useAppStore';
import { colors, motion, sizes, spacing } from '@/theme';
import { Video } from '@/types';
import { ProgressScrubber } from './ProgressScrubber';

/** điều khiển tự ẩn sau khoảng này khi đang phát */
const CONTROLS_HIDE_MS = 3000;
/** tốc độ phát xoay vòng khi bấm nút "1x" */
const SPEEDS = [1, 1.5, 2, 0.5] as const;

export type FullscreenLayerProps = {
  video: Video;
  /** kích thước màn hình NGANG thật (iPhone đã xoay) */
  width: number;
  height: number;
  paused: boolean;
  onTogglePause: () => void;
  onExit: () => void;
  current: number;
  duration: number;
  onScrubStart: () => void;
  onSeek: (t: number) => void;
  onScrubEnd: (t: number) => void;
  speed: number;
  onSpeed: (rate: number) => void;
  commentsOpen: boolean;
  commentsWidth: number;
  onToggleComments: () => void;
};

/**
 * Điều khiển toàn màn hình ngang (docs/design/03 mục C) — iPhone xoay thật, nên cuộn/gõ bình luận bình thường.
 * Bố cục: trên = ← · chú thích · ⋯ / thẻ tác giả + theo dõi; giữa = phát/dừng;
 * dưới = "00:20 / 00:29", thanh tua, hàng tim · bình luận · lưu ... tốc độ.
 * Mặc định chỉ có video; chạm → hiện, tự ẩn sau 3 giây khi đang phát.
 */
export function FullscreenLayer(props: FullscreenLayerProps) {
  const { video, width, height, paused, commentsOpen, commentsWidth } = props;
  const insets = useSafeAreaInsets();
  const author = useAppStore((s) => s.users[video.userId]);
  const meId = useAppStore((s) => s.meId);
  const liked = useAppStore((s) => !!s.liked[video.id]);
  const saved = useAppStore((s) => !!s.saved[video.id]);
  const following = useAppStore((s) => !!s.following[video.userId]);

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
  /** bấm bất kỳ nút nào → giữ điều khiển thêm 3 giây */
  const touch = (fn: () => void) => () => {
    fn();
    scheduleHide();
  };

  const { onScrubStart: scrubStart, onScrubEnd: scrubEnd } = props;
  const onScrubStart = useCallback(() => {
    scrubbing.current = true;
    if (hideTimer.current) clearTimeout(hideTimer.current);
    scrubStart();
  }, [scrubStart]);
  const onScrubEnd = useCallback(
    (t: number) => {
      scrubbing.current = false;
      scrubEnd(t);
      scheduleHide();
    },
    [scrubEnd, scheduleHide],
  );

  const show = controls || paused;
  const videoW = width - (commentsOpen ? commentsWidth : 0);
  const { toggleLike, toggleSave, toggleFollow } = useAppStore.getState();

  return (
    <Animated.View entering={FadeIn.duration(motion.normal)} style={[styles.layer, { width, height }]}>
      <View style={styles.video}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => !scrubbing.current && setControls((v) => !v)}
          accessibilityLabel={show ? 'Ẩn điều khiển' : 'Hiện điều khiển'}
        />

        {show && (
          <Animated.View entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(motion.normal)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <View style={styles.dim} pointerEvents="none" />

            {/* ---- trên ---- */}
            <View style={[styles.top, { paddingLeft: insets.left + spacing.sm, paddingRight: spacing.sm, paddingTop: Math.max(insets.top, spacing.md) }]} pointerEvents="box-none">
              <View style={styles.topRow} pointerEvents="box-none">
                <IconButton icon="chevron-back" label="Thoát toàn màn hình" onPress={props.onExit} />
                <Text variant="headline" overlay numberOfLines={1} style={styles.caption}>
                  {video.caption || video.hashtags.map((t) => `#${t}`).join(' ')}
                </Text>
                <IconButton icon="ellipsis-horizontal" label="Tùy chọn" onPress={scheduleHide} />
              </View>
              {author && (
                <GlassView rounded="pill" style={styles.authorChip}>
                  <Avatar uri={author.avatar} size={sizes.avatarSm} />
                  <Text variant="bodyStrong" overlay numberOfLines={1}>
                    {author.displayName}
                  </Text>
                  {!following && author.id !== meId && (
                    <Pressable
                      onPress={touch(() => {
                        haptic.success();
                        toggleFollow(author.id);
                      })}
                      accessibilityRole="button"
                      accessibilityLabel={`Theo dõi ${author.displayName}`}
                      hitSlop={spacing.sm}
                      style={styles.follow}
                    >
                      <Ionicons name="add" size={sizes.iconSm} color={colors.text} />
                    </Pressable>
                  )}
                </GlassView>
              )}
            </View>

            {/* ---- giữa ---- */}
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

            {/* ---- dưới: thời gian + thanh tua + hàng hành động ---- */}
            <ProgressScrubber
              current={props.current}
              duration={props.duration}
              width={videoW}
              bottom={Math.max(insets.bottom, spacing.sm) + sizes.hitSlop + spacing.xs}
              paused
              onScrubStart={onScrubStart}
              onSeek={props.onSeek}
              onScrubEnd={onScrubEnd}
            />
            <View style={[styles.bottomRow, { bottom: Math.max(insets.bottom, spacing.sm), paddingLeft: insets.left + spacing.md, paddingRight: spacing.md }]}>
              <Action
                icon={liked ? 'heart' : 'heart-outline'}
                color={liked ? colors.like : colors.text}
                count={likeCount(video, liked)}
                label={liked ? 'Bỏ thích' : 'Thích'}
                onPress={touch(() => {
                  haptic.press();
                  toggleLike(video.id);
                })}
              />
              <Action icon="chatbubble-ellipses" count={video.comments} label="Bình luận" onPress={touch(props.onToggleComments)} />
              <Action
                icon={saved ? 'bookmark' : 'bookmark-outline'}
                color={saved ? colors.warning : colors.text}
                count={saveCount(video, saved)}
                label={saved ? 'Bỏ lưu' : 'Lưu'}
                onPress={touch(() => {
                  haptic.press();
                  toggleSave(video.id);
                })}
              />
              <View style={styles.flex} />
              <Pressable
                onPress={touch(() => {
                  haptic.select();
                  const i = SPEEDS.indexOf(props.speed as (typeof SPEEDS)[number]);
                  props.onSpeed(SPEEDS[(i + 1) % SPEEDS.length]);
                })}
                accessibilityRole="button"
                accessibilityLabel={`Tốc độ phát ${props.speed}x`}
                style={styles.speed}
              >
                <Text variant="headline" overlay>
                  {props.speed}x
                </Text>
              </Pressable>
            </View>
          </Animated.View>
        )}
      </View>

      {commentsOpen && (
        <Animated.View
          entering={FadeIn.duration(motion.normal)}
          exiting={FadeOut.duration(motion.fast)}
          style={[styles.comments, { width: commentsWidth, paddingRight: insets.right }]}
        >
          <CommentsPanel videoId={video.id} height={0} variant="side" onClose={props.onToggleComments} />
        </Animated.View>
      )}
    </Animated.View>
  );
}

function Action({ icon, color = colors.text, count, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; color?: string; count: number; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <Ionicons name={icon} size={sizes.icon} color={color} />
      <Text variant="bodyStrong" overlay>
        {formatCount(count)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0, flexDirection: 'row' },
  flex: { flex: 1 },
  video: { flex: 1 },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  top: { position: 'absolute', top: 0, left: 0, right: 0, gap: spacing.sm },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  caption: { flex: 1 },
  authorChip: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start', paddingLeft: spacing.xs, paddingRight: spacing.xs, paddingVertical: spacing.xs, marginLeft: sizes.hitSlop },
  follow: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.like, alignItems: 'center', justifyContent: 'center', marginLeft: spacing.xs },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  playBtn: { width: sizes.hitSlop + spacing.xl, height: sizes.hitSlop + spacing.xl, alignItems: 'center', justifyContent: 'center' },
  bottomRow: { position: 'absolute', left: 0, right: 0, height: sizes.hitSlop, flexDirection: 'row', alignItems: 'center', gap: spacing.xl },
  action: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: sizes.hitSlop },
  speed: { minWidth: sizes.hitSlop, minHeight: sizes.hitSlop, alignItems: 'center', justifyContent: 'center' },
  comments: { backgroundColor: colors.surface, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border },
  pressed: { opacity: 0.7 },
});
