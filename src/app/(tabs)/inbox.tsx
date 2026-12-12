import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { useTabBarSpace } from '@/components/navigation/GlassTabBar';
import { Avatar, EmptyState, Header, ScalePressable, Screen, Text } from '@/components/ui';
import { notifications } from '@/data/mock';
import { timeAgo } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, sizes, spacing } from '@/theme';
import { AppNotification, NotificationKind } from '@/types';

const KIND: Record<NotificationKind, { icon: keyof typeof Ionicons.glyphMap; color: string; text: string }> = {
  like: { icon: 'heart', color: colors.like, text: 'đã thích video của bạn' },
  comment: { icon: 'chatbubble', color: colors.accentAlt, text: 'đã bình luận' },
  follow: { icon: 'person-add', color: colors.accent, text: 'đã bắt đầu theo dõi bạn' },
  mention: { icon: 'at', color: colors.warning, text: 'đã nhắc đến bạn' },
};

function Row({ n }: { n: AppNotification }) {
  const user = useAppStore((s) => s.users[n.userId]);
  const video = useAppStore((s) => (n.videoId ? s.videos.find((v) => v.id === n.videoId) : undefined));
  const k = KIND[n.kind];
  return (
    <ScalePressable
      scaleTo={0.98}
      style={styles.row}
      onPress={() => (video ? router.push({ pathname: '/video/[id]', params: { id: video.id } }) : router.push(`/user/${user.id}`))}
    >
      <View>
        <Avatar uri={user.avatar} />
        <View style={[styles.badge, { backgroundColor: k.color }]}>
          <Ionicons name={k.icon} size={10} color={colors.textOnAccent} />
        </View>
      </View>
      <View style={styles.body}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {user.displayName}
        </Text>
        <Text variant="caption" tone="secondary" numberOfLines={2}>
          {k.text}
          {n.text ? `: ${n.text}` : ''} · {timeAgo(n.createdAt)}
        </Text>
      </View>
      {!n.read && <View style={styles.dot} />}
    </ScalePressable>
  );
}

export default function InboxScreen() {
  const bottom = useTabBarSpace();
  return (
    <Screen>
      <Header title="Hộp thư" large />
      <FlatList
        data={notifications}
        keyExtractor={(n) => n.id}
        renderItem={({ item }) => <Row n={item} />}
        contentContainerStyle={{ paddingBottom: bottom }}
        ListHeaderComponent={
          <Text variant="caption" tone="tertiary" style={styles.section}>
            HOẠT ĐỘNG MỚI
          </Text>
        }
        ListEmptyComponent={<EmptyState icon="notifications-outline" title="Chưa có thông báo" />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  body: { flex: 1, gap: spacing.xxs },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  dot: { width: sizes.iconSm / 2, height: sizes.iconSm / 2, borderRadius: radius.pill, backgroundColor: colors.accent },
});
