import { useEffect } from 'react';
import { DimensionValue, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { colors, motion, radius } from '@/theme';

export type SkeletonProps = { width?: DimensionValue; height?: DimensionValue; rounded?: number; style?: ViewStyle };

export function Skeleton({ width = '100%', height = 16, rounded = radius.sm, style }: SkeletonProps) {
  const o = useSharedValue(0.4);
  useEffect(() => {
    o.value = withRepeat(withTiming(0.9, { duration: motion.slow * 2 }), -1, true);
  }, [o]);
  const anim = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width, height, borderRadius: rounded, backgroundColor: colors.surfaceRaised }, style, anim]} />;
}
