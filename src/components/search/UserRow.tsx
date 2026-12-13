import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Avatar, Button, Text } from '@/components/ui';
import { formatCount } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { colors, sizes, spacing } from '@/theme';
import { User } from '@/types';

export type UserRowProps = { user: User; onOpen?: () => void };

/** Một dòng người dùng: avatar · tên · @username · follower · nút Theo dõi. */
export function UserRow({ user, onOpen }: UserRowProps) {
  const following = useAppStore((s) => !!s.following[user.id]);
  const { toggleFollow } = useAppStore.getState();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Trang của ${user.displayName}`}
      onPress={() => {
        onOpen?.();
        router.push(`/user/${user.id}`);
      }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Avatar uri={user.avatar} size={sizes.avatar + 8} />
      <View style={styles.info}>
        <View style={styles.nameLine}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
            {user.displayName}
          </Text>
          {user.verified && <Ionicons name="checkmark-circle" size={sizes.iconSm - 2} color={colors.accentAlt} />}
        </View>
        <Text variant="caption" tone="tertiary" numberOfLines={1}>
          @{user.username} · {formatCount(user.followers)} follower
        </Text>
      </View>
      <Button
        compact
        title={following ? 'Đang theo dõi' : 'Theo dõi'}
        variant={following ? 'secondary' : 'primary'}
        onPress={() => toggleFollow(user.id)}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  pressed: { backgroundColor: colors.surfaceRaised },
  info: { flex: 1, gap: spacing.xxs },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  shrink: { flexShrink: 1 },
});
