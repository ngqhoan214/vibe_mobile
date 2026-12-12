import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar, Button, Chip, EmptyState, Text } from '@/components/ui';
import { VideoGrid } from '@/components/video/VideoGrid';
import { formatCount } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { useAppStore } from '@/store/useAppStore';
import { colors, sizes, spacing } from '@/theme';

type Tab = 'videos' | 'liked' | 'saved';

export function ProfileView({ userId, bottomPadding = 0 }: { userId: string; bottomPadding?: number }) {
  const user = useAppStore((s) => s.users[userId]);
  const meId = useAppStore((s) => s.meId);
  const videos = useAppStore((s) => s.videos);
  const liked = useAppStore((s) => s.liked);
  const saved = useAppStore((s) => s.saved);
  const isFollowing = useAppStore((s) => !!s.following[userId]);
  const followingCount = useAppStore((s) => Object.values(s.following).filter(Boolean).length);
  const isMe = userId === meId;
  const [tab, setTab] = useState<Tab>('videos');

  const data = useMemo(() => {
    if (tab === 'liked') return videos.filter((v) => liked[v.id]);
    if (tab === 'saved') return videos.filter((v) => saved[v.id]);
    return videos.filter((v) => v.userId === userId);
  }, [tab, videos, liked, saved, userId]);

  const followers = user.followers + (!isMe && isFollowing ? 1 : 0);
  const stats: [string, number][] = [
    ['Đang theo dõi', isMe ? followingCount : user.following],
    ['Người theo dõi', followers],
    ['Lượt thích', user.likes],
  ];

  const header = (
    <View style={styles.header}>
      <Avatar uri={user.avatar} size={sizes.avatarLg} ring />
      <Text variant="title">{user.displayName}</Text>
      <Text variant="caption" tone="secondary">
        @{user.username}
      </Text>

      <View style={styles.stats}>
        {stats.map(([label, n]) => (
          <View key={label} style={styles.stat}>
            <Text variant="headline">{formatCount(n)}</Text>
            <Text variant="caption" tone="tertiary">
              {label}
            </Text>
          </View>
        ))}
      </View>

      {isMe ? (
        <Button title="Sửa hồ sơ" variant="secondary" icon="create-outline" compact />
      ) : (
        <Button
          title={isFollowing ? 'Đang theo dõi' : 'Theo dõi'}
          variant={isFollowing ? 'secondary' : 'primary'}
          icon={isFollowing ? 'checkmark' : 'person-add-outline'}
          compact
          onPress={() => {
            haptic.success();
            useAppStore.getState().toggleFollow(userId);
          }}
        />
      )}

      {!!user.bio && (
        <Text variant="body" tone="secondary" center>
          {user.bio}
        </Text>
      )}

      {isMe && (
        <View style={styles.tabs}>
          <Chip label="Video" active={tab === 'videos'} onPress={() => setTab('videos')} />
          <Chip label="Đã thích" active={tab === 'liked'} onPress={() => setTab('liked')} />
          <Chip label="Đã lưu" active={tab === 'saved'} onPress={() => setTab('saved')} />
        </View>
      )}
      <View style={styles.divider} />
    </View>
  );

  const emptyMsg: Record<Tab, [string, string]> = {
    videos: ['Chưa có video', isMe ? 'Nhấn nút + để đăng video đầu tiên.' : 'Người này chưa đăng video nào.'],
    liked: ['Chưa thích video nào', 'Chạm đúp vào video để thả tim.'],
    saved: ['Chưa lưu video nào', 'Nhấn biểu tượng dấu trang để lưu.'],
  };

  return (
    <VideoGrid
      videos={data}
      header={header}
      source={`${tab}:${userId}`}
      bottomPadding={bottomPadding}
      empty={<EmptyState icon="film-outline" title={emptyMsg[tab][0]} message={emptyMsg[tab][1]} />}
    />
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xl, paddingTop: spacing.sm },
  stats: { flexDirection: 'row', gap: spacing.xxl, marginVertical: spacing.sm },
  stat: { alignItems: 'center' },
  tabs: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  divider: { alignSelf: 'stretch', height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginTop: spacing.md },
});
