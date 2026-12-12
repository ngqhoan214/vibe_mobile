import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, PanResponder, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { SHEET_TIMING } from '@/components/feed/FeedContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, EmptyState, IconButton, Text } from '@/components/ui';
import { formatCount, timeAgo } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, sizes, spacing, typography } from '@/theme';
import { Comment } from '@/types';

const CLOSE_DRAG = 90;

function CommentRow({ c, onOpenUser }: { c: Comment; onOpenUser: (id: string) => void }) {
  const user = useAppStore((s) => s.users[c.userId]);
  const liked = useAppStore((s) => !!s.likedComments[c.id]);
  return (
    <View style={styles.row}>
      <Pressable onPress={() => onOpenUser(user.id)} accessibilityLabel={user.displayName} style={({ pressed }) => pressed && styles.dim}>
        <Avatar uri={user.avatar} size={sizes.avatarSm + 4} />
      </Pressable>
      <View style={styles.body}>
        <Text variant="caption" tone="secondary">
          {user.displayName} · {timeAgo(c.createdAt)}
        </Text>
        <Text variant="body">{c.text}</Text>
      </View>
      {/* nhấn: chỉ sáng lên, không phóng to (quy tắc UI) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={liked ? 'Bỏ thích bình luận' : 'Thích bình luận'}
        hitSlop={8}
        style={styles.like}
        onPress={() => {
          haptic.tap();
          useAppStore.getState().toggleCommentLike(c.id);
        }}
      >
        {({ pressed }) => (
          <>
            <View style={[styles.likeIcon, pressed && styles.likeIconPressed]}>
              <Ionicons name={liked ? 'heart' : 'heart-outline'} size={sizes.iconSm} color={liked ? colors.like : colors.textTertiary} />
            </View>
            <Text variant="micro" tone="tertiary">
              {formatCount(c.likes + (liked ? 1 : 0))}
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

export type CommentsPanelProps = {
  videoId: string;
  height: number;
  progress: SharedValue<number>;
  onClose: () => void;
};

/** Bảng bình luận nằm dưới video đã thu nhỏ. Đóng: ✕, kéo thanh nắm xuống, hoặc chạm video. */
export function CommentsPanel({ videoId, height, progress, onClose }: CommentsPanelProps) {
  const insets = useSafeAreaInsets();
  const all = useAppStore((s) => s.comments);
  const me = useAppStore((s) => s.users[s.meId]);
  const total = useAppStore((s) => s.videos.find((v) => v.id === videoId)?.comments ?? 0);
  const list = useMemo(() => all.filter((c) => c.videoId === videoId), [all, videoId]);
  const [text, setText] = useState('');
  /** vị trí cuộn của danh sách — chỉ cho kéo đóng khi đang ở đầu danh sách */
  const listOffset = useRef(0);

  /**
   * Kéo xuống ở BẤT KỲ đâu trong khung (khi danh sách đang ở đầu) để đóng.
   * Kéo điều khiển trực tiếp `progress` → video lớn dần theo ngón tay, không nảy.
   */
  const pan = useMemo(() => {
    const isPullDown = (dy: number, dx: number) => dy > 8 && dy > Math.abs(dx) * 1.5 && listOffset.current <= 0;
    const release = (dy: number, vy: number) => {
      if (dy > CLOSE_DRAG || vy > 1.2) onClose();
      else progress.value = withTiming(1, SHEET_TIMING);
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => isPullDown(g.dy, g.dx),
      onMoveShouldSetPanResponder: (_, g) => isPullDown(g.dy, g.dx),
      onPanResponderGrant: () => Keyboard.dismiss(),
      onPanResponderMove: (_, g) => {
        progress.value = Math.min(1, Math.max(0, 1 - Math.max(0, g.dy) / height));
      },
      onPanResponderRelease: (_, g) => release(g.dy, g.vy),
      onPanResponderTerminate: (_, g) => release(g.dy, g.vy),
    });
  }, [height, onClose, progress]);

  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * height }],
  }));

  const send = () => {
    const t = text.trim();
    if (!t) return;
    haptic.success();
    useAppStore.getState().addComment(videoId, t);
    setText('');
  };

  const openUser = (id: string) => {
    onClose();
    router.push(`/user/${id}`);
  };

  return (
    <Animated.View {...pan.panHandlers} style={[styles.panel, { height }, anim]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.head}>
          <View style={styles.grabber} />
          <Text variant="headline">{formatCount(total)} bình luận</Text>
          <IconButton icon="close" label="Đóng bình luận" onPress={onClose} style={styles.close} />
        </View>
        <FlatList
          style={styles.flex}
          data={list}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => <CommentRow c={item} onOpenUser={openUser} />}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          onScroll={(e) => {
            listOffset.current = e.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}
          bounces={false}
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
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
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    overflow: 'hidden',
  },
  head: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  grabber: { width: 36, height: 5, borderRadius: radius.pill, backgroundColor: colors.borderStrong, marginBottom: spacing.sm },
  close: { position: 'absolute', right: spacing.sm, top: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  body: { flex: 1, gap: spacing.xxs },
  dim: { opacity: 0.7 },
  like: { alignItems: 'center', minWidth: sizes.hitSlop - 12 },
  likeIcon: { width: 30, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  likeIconPressed: { backgroundColor: colors.pressGlow },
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
