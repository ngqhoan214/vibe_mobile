import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Href, router } from 'expo-router';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassView, ScalePressable, Text } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { useUIStore } from '@/store/useUIStore';
import { colors, gradients, motion, radius, sizes, spacing } from '@/theme';

type TabDef = {
  name: string;
  href: Href;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
};

export const TABS: TabDef[] = [
  { name: 'index', href: '/', label: 'Trang chủ', icon: 'home-outline', iconActive: 'home' },
  { name: 'discover', href: '/discover', label: 'Khám phá', icon: 'compass-outline', iconActive: 'compass' },
  { name: 'create', href: '/create', label: 'Tạo', icon: 'add', iconActive: 'add' },
  { name: 'inbox', href: '/inbox', label: 'Hộp thư', icon: 'chatbubbles-outline', iconActive: 'chatbubbles' },
  { name: 'profile', href: '/profile', label: 'Hồ sơ', icon: 'person-outline', iconActive: 'person' },
];

const MARGIN = spacing.md;

/** Khoảng trống nội dung cần chừa cho tab bar nổi. */
export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return sizes.tabBarHeight + Math.max(insets.bottom, MARGIN) + spacing.xs;
}

type Props = {
  state: { index: number; routes: { key: string; name: string }[] };
};

/** Tab bar kính mờ nổi (floating glass pill). */
export function GlassTabBar({ state }: Props) {
  const insets = useSafeAreaInsets();
  const activeName = state.routes[state.index]?.name;
  const immersive = useUIStore((s) => s.immersive);
  const hidden = useDerivedValue(() => withTiming(immersive ? 1 : 0, { duration: motion.normal }), [immersive]);
  const hideStyle = useAnimatedStyle(() => ({
    opacity: 1 - hidden.value,
    transform: [{ translateY: hidden.value * (sizes.tabBarHeight + insets.bottom + MARGIN) }],
  }));

  return (
    <Animated.View
      pointerEvents={immersive ? 'none' : 'box-none'}
      style={[styles.wrap, { paddingBottom: Math.max(insets.bottom - spacing.sm, MARGIN) }, hideStyle]}
    >
      <GlassView rounded="xl" style={styles.bar}>
        {TABS.map((tab) => {
          const focused = activeName === tab.name;
          const go = () => {
            haptic.select();
            if (tab.name === 'create') return router.push(tab.href);
            router.navigate(tab.href);
          };

          if (tab.name === 'create') {
            return (
              <ScalePressable key={tab.name} accessibilityRole="button" accessibilityLabel="Tạo video" onPress={go} style={styles.item}>
                <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.create}>
                  <Ionicons name="add" size={sizes.icon + 4} color={colors.textOnAccent} />
                </LinearGradient>
              </ScalePressable>
            );
          }

          return (
            <ScalePressable
              key={tab.name}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={tab.label}
              onPress={go}
              style={styles.item}
            >
              <Ionicons name={focused ? tab.iconActive : tab.icon} size={sizes.icon} color={focused ? colors.text : colors.textTertiary} />
              <Text variant="micro" tone={focused ? 'primary' : 'tertiary'}>
                {tab.label}
              </Text>
            </ScalePressable>
          );
        })}
      </GlassView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: MARGIN },
  bar: { height: sizes.tabBarHeight, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xs },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xxs, minHeight: sizes.hitSlop },
  create: { width: 52, height: 38, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
