import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { colors, motion } from '@/theme';

export type Burst = { id: number; x: number; y: number };

/** Hiệu ứng tim bay lên khi chạm đúp. */
export function HeartBurst({ burst, onDone }: { burst: Burst; onDone: (id: number) => void }) {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(1);
  const ty = useSharedValue(0);
  const rot = (burst.id % 3) * 12 - 12;

  useEffect(() => {
    scale.value = withSequence(withSpring(1.2, motion.spring), withTiming(1, { duration: motion.fast }));
    ty.value = withTiming(-80, { duration: motion.slow * 2 });
    opacity.value = withTiming(0, { duration: motion.slow * 2 }, (fin) => {
      if (fin) runOnJS(onDone)(burst.id);
    });
  }, [burst.id, onDone, opacity, scale, ty]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: ty.value }, { scale: scale.value }, { rotate: `${rot}deg` }],
  }));

  return (
    <Animated.View pointerEvents="none" style={[styles.heart, { left: burst.x - SIZE / 2, top: burst.y - SIZE / 2 }, style]}>
      <Ionicons name="heart" size={SIZE} color={colors.like} />
    </Animated.View>
  );
}

const SIZE = 96;
const styles = StyleSheet.create({ heart: { position: 'absolute' } });
