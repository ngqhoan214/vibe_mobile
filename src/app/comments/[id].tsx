import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, EmptyState, IconButton, ScalePressable, Text } from '@/components/ui';
import { formatCount, timeAgo } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, sizes, spacing, typography } from '@/theme';
import { Comment } from '@/types';

function CommentRow({ c }: { c: Comment }) {
  const user = useAppStore((s) => s.users[c.userId]);
  const [liked, setLiked] = useState(false);
  return (
    <View style={styles.row}>
      <ScalePressable onPress={() => router.push(`/user/${user.id}`)} accessibilityLabel={user.displayName}>
        <Avatar uri={user.avatar} size={sizes.avatarSm + 4} />
      </ScalePressable>
      <View style={styles.body}>
        <Text variant="caption" tone="secondary">
          {user.displayName} · {timeAgo(c.createdAt)}
        </Text>
        <Text variant="body">{c.text}</Text>
      </View>
      <ScalePressable
        accessibilityLabel="Thích bình luận"
        style={styles.like}
        onPress={() => {
          haptic.tap();
          setLiked((l) => !l);
        }}
      >
        <Ionicons name={liked ? 'heart' : 'heart-outline'} size={sizes.iconSm} color={liked ? colors.like : colors.textTertiary} />
        <Text variant="micro" tone="tertiary">
          {formatCount(c.likes + (liked ? 1 : 0))}
        </Text>
      </ScalePressable>
    </View>
  );
}

export default function CommentsSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const all = useAppStore((s) => s.comments);
  const me = useAppStore((s) => s.users[s.meId]);
  const total = useAppStore((s) => s.videos.find((v) => v.id === id)?.comments ?? 0);
  const list = useMemo(() => all.filter((c) => c.videoId === id), [all, id]);
  const [text, setText] = useState('');

  const send = () => {
    const t = text.trim();
    if (!t) return;
    haptic.success();
    useAppStore.getState().addComment(id, t);
    setText('');
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <FlatList
        style={styles.list}
        data={list}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <CommentRow c={item} />}
        keyboardDismissMode="interactive"
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        // tiêu đề nằm trong danh sách và dính trên cùng → không bao giờ bị nội dung đè lên
        stickyHeaderIndices={[0]}
        ListHeaderComponent={
          <View style={styles.head}>
            <Text variant="headline">{formatCount(total)} bình luận</Text>
            <IconButton icon="close" label="Đóng" onPress={() => router.back()} style={styles.close} />
          </View>
        }
        ListEmptyComponent={<EmptyState icon="chatbubble-outline" title="Chưa có bình luận" message="Hãy là người đầu tiên bình luận!" />}
      />
      <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <Avatar uri={me.avatar} size={sizes.avatarSm} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Thêm bình luận..."
          placeholderTextColor={colors.textTertiary}
          style={styles.input}
          keyboardAppearance="dark"
          selectionColor={colors.accent}
          returnKeyType="send"
          onSubmitEditing={send}
        />
        <IconButton icon="arrow-up-circle" label="Gửi" size={sizes.iconLg} color={text.trim() ? colors.accent : colors.textTertiary} onPress={send} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  list: { flex: 1 },
  head: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  close: { position: 'absolute', right: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  body: { flex: 1, gap: spacing.xxs },
  like: { alignItems: 'center', minWidth: sizes.hitSlop - 12 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    minHeight: sizes.hitSlop - 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    color: colors.text,
    ...typography.body,
  },
});
