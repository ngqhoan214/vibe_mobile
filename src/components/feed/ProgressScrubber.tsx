import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Text } from '@/components/ui';
import { formatDuration } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { colors, motion, radius, spacing } from '@/theme';

export type ProgressScrubberProps = {
  current: number;
  duration: number;
  width: number;
  /** khoảng cách từ đáy màn hình tới thanh */
  bottom: number;
  /** đang tạm dừng → hiện "đã xem / tổng" phía trên thanh */
  paused: boolean;
  onScrubStart: () => void;
  onSeek: (time: number) => void;
  onScrubEnd: (time: number) => void;
  /**
   * Trục kéo trên màn hình thật. "y" khi thanh nằm trong lớp đã xoay 90° (toàn màn hình ngang):
   * cử chỉ báo toạ độ màn hình chưa xoay → kéo "sang phải" của video = kéo xuống.
   */
  axis?: 'x' | 'y';
};

/** player báo thời gian mỗi 0,25 s → thanh trượt tuyến tính đúng khoảng đó, liền mạch giữa hai lần báo */
const TICK_MS = 250;

/** vùng chạm cao hơn thanh để dễ kéo */
const HIT = 28;

/**
 * Thanh tiến trình dưới video (docs/design/03):
 * - Kéo sang trái = tua lùi, kéo sang phải = tua tới (tương đối theo quãng kéo, cả bề rộng = cả video).
 * - Khi kéo: thanh dày lên + hiện "hiện tại / tổng" lớn ở giữa.
 * - Khi tạm dừng: hiện "đã xem / tổng" nhỏ ngay trên thanh.
 */
export function ProgressScrubber({ current, duration, width, bottom, paused, onScrubStart, onSeek, onScrubEnd, axis = 'x' }: ProgressScrubberProps) {
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const startTime = useRef(0);
  const live = useRef({ current, duration });
  live.current = { current, duration };

  const pan = useMemo(() => {
    const timeFor = (dx: number) => {
      const d = live.current.duration;
      return Math.min(d, Math.max(0, startTime.current + (dx / Math.max(1, width)) * d));
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => live.current.duration > 0,
      onMoveShouldSetPanResponder: () => live.current.duration > 0,
      onPanResponderTerminationRequest: () => false, // không nhường cho cuộn feed / lướt ngang
      onPanResponderGrant: () => {
        startTime.current = live.current.current;
        setScrubTime(live.current.current);
        haptic.select();
        onScrubStart();
      },
      onPanResponderMove: (_, g) => {
        const t = timeFor(axis === 'y' ? g.dy : g.dx);
        setScrubTime(t);
        onSeek(t);
      },
      onPanResponderRelease: (_, g) => {
        const t = timeFor(axis === 'y' ? g.dy : g.dx);
        setScrubTime(null);
        onScrubEnd(t);
      },
      onPanResponderTerminate: (_, g) => {
        const t = timeFor(axis === 'y' ? g.dy : g.dx);
        setScrubTime(null);
        onScrubEnd(t);
      },
    });
  }, [width, onScrubStart, onSeek, onScrubEnd, axis]);

  const shown = scrubTime ?? current;
  const ratio = duration > 0 ? Math.min(1, shown / duration) : 0;
  const scrubbing = scrubTime !== null;

  /*
   * Thanh chạy MƯỢT: không nhảy theo từng lần báo thời gian mà trượt tuyến tính tới vị trí mới.
   * Đang kéo / tua / quay vòng về đầu → đặt thẳng (không trượt lùi qua cả thanh).
   */
  const fill = useSharedValue(ratio);
  useEffect(() => {
    const jump = scrubbing || paused || ratio < fill.value || ratio - fill.value > 0.1;
    fill.value = jump ? ratio : withTiming(ratio, { duration: TICK_MS, easing: Easing.linear });
  }, [ratio, scrubbing, paused, fill]);
  const fillStyle = useAnimatedStyle(() => ({ width: fill.value * width }));
  const knobStyle = useAnimatedStyle(() => ({ transform: [{ translateX: fill.value * width }] }));

  return (
    <>
      {scrubbing && (
        <Animated.View entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(motion.fast)} style={[styles.bigWrap, { bottom: bottom + HIT + spacing.lg }]} pointerEvents="none">
          <Text variant="display" overlay>
            {formatDuration(shown)}
            <Text variant="title" tone="secondary" overlay>
              {'  /  '}
              {formatDuration(duration)}
            </Text>
          </Text>
        </Animated.View>
      )}

      {paused && !scrubbing && duration > 0 && (
        <Animated.View entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(motion.fast)} style={[styles.smallWrap, { bottom: bottom + spacing.md }]} pointerEvents="none">
          {/* tạm dừng: thời gian TO, dễ đọc */}
          <Text variant="title" overlay>
            {formatDuration(shown)}
            <Text variant="headline" tone="secondary" overlay>
              {'  /  '}
              {formatDuration(duration)}
            </Text>
          </Text>
        </Animated.View>
      )}

      <View {...pan.panHandlers} style={[styles.hit, { bottom: bottom - HIT / 2 }]} accessibilityRole="adjustable" accessibilityLabel="Thanh tua video">
        <View style={[styles.track, (scrubbing || paused) && styles.trackThick]}>
          <Animated.View style={[styles.fill, fillStyle]} />
          {(scrubbing || paused) && <Animated.View style={[styles.knob, knobStyle]} />}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  hit: { position: 'absolute', left: 0, right: 0, height: HIT, justifyContent: 'center' },
  track: { height: 2, backgroundColor: colors.border },
  trackThick: { height: 4, backgroundColor: colors.borderStrong },
  fill: { height: '100%', backgroundColor: colors.text },
  knob: { position: 'absolute', left: 0, top: -4, width: 12, height: 12, marginLeft: -6, borderRadius: radius.pill, backgroundColor: colors.text },
  smallWrap: { position: 'absolute', left: spacing.lg },
  bigWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
