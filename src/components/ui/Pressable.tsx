import { Pressable as RNPressable, PressableProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { motion } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(RNPressable);

export type ScalePressableProps = PressableProps & { scaleTo?: number };

/** Pressable có hiệu ứng thu nhỏ khi nhấn — dùng cho mọi phần tử bấm được. */
export function ScalePressable({ style, onPressIn, onPressOut, scaleTo = 0.94, ...rest }: ScalePressableProps) {
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        scale.value = withSpring(scaleTo, motion.spring);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.value = withSpring(1, motion.spring);
        onPressOut?.(e);
      }}
      style={[style as object, anim]}
    />
  );
}
