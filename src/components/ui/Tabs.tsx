import { useEffect, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { haptic } from '@/lib/haptics';
import { colors, motion, radius, sizes, spacing } from '@/theme';
import { Text } from './Text';

export type TabItem<K extends string> = { key: K; label: string };

export type TabsProps<K extends string> = {
  items: TabItem<K>[];
  value: K;
  onChange: (key: K) => void;
};

const TIMING = { duration: motion.normal, easing: Easing.out(Easing.cubic) };

/** Thẻ ngang chia đều, gạch chân trượt (không nảy) dưới thẻ đang chọn. */
export function Tabs<K extends string>({ items, value, onChange }: TabsProps<K>) {
  const [width, setWidth] = useState(0);
  const index = Math.max(0, items.findIndex((t) => t.key === value));
  const tabW = items.length ? width / items.length : 0;
  const x = useSharedValue(0);

  useEffect(() => {
    x.value = width ? withTiming(index * tabW, TIMING) : 0;
  }, [index, tabW, width, x]);

  const bar = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View accessibilityRole="tablist" style={styles.root} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {items.map((t) => {
        const active = t.key === value;
        return (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (active) return;
              haptic.select();
              onChange(t.key);
            }}
            style={styles.tab}
          >
            <Text variant="bodyStrong" tone={active ? 'primary' : 'tertiary'}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
      {width > 0 && (
        <Animated.View style={[styles.barTrack, { width: tabW }, bar]}>
          <View style={styles.bar} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  tab: { flex: 1, minHeight: sizes.hitSlop, alignItems: 'center', justifyContent: 'center' },
  barTrack: { position: 'absolute', left: 0, bottom: 0, alignItems: 'center' },
  bar: { width: spacing.xxxl, height: spacing.xxs + 1, borderRadius: radius.pill, backgroundColor: colors.text },
});
