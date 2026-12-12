import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ComponentRef, useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, PanResponder, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SHEET_TIMING } from '@/components/feed/FeedContext';
import { Avatar, EmptyState, IconButton, Text } from '@/components/ui';
import { formatCount, timeAgo } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, sizes, spacing, typography } from '@/theme';
import { Comment } from '@/types';

const CLOSE_DRAG = 90;
/** số phản hồi hiện thêm mỗi lần nhấn (docs/design/02 mục A) */
const REPLY_PAGE = 5;

type ReplyTarget = { rootId: string; userId: string };

// ---------------------------------------------------------------------------
// Một bình luận (gốc hoặc phản hồi)
// ---------------------------------------------------------------------------
function CommentItem({
  c,
  isReply,
  onReply,
  onOpenUser,
}: {
  c: Comment;
  isReply?: boolean;
  onReply: (c: Comment) => void;
  onOpenUser: (id: string) => void;
}) {
  const user = useAppStore((s) => s.users[c.userId]);
  const replyTo = useAppStore((s) => (c.replyToUserId ? s.users[c.replyToUserId] : undefined));
  const liked = useAppStore((s) => !!s.likedComments[c.id]);
  const avatarSize = isReply ? sizes.avatarSm - 4 : sizes.avatarSm + 4;

  return (
    <View style={[styles.item, isReply && styles.replyItem]}>
      <Pressable onPress={() => onOpenUser(user.id)} accessibilityLabel={user.displayName} style={({ pressed }) => pressed && styles.dim}>
        <Avatar uri={user.avatar} size={avatarSize} />
      </Pressable>
      <View style={styles.body}>
        <Text variant="caption" tone="secondary" numberOfLines={1}>
          {user.displayName}
          {replyTo && (
            <Text variant="caption" tone="tertiary">
              {'  ▸ '}
              {replyTo.displayName}
            </Text>
          )}
        </Text>
        <Text variant="body">{c.text}</Text>
        <View style={styles.metaRow}>
          <Text variant="caption" tone="tertiary">
            {timeAgo(c.createdAt)}
          </Text>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => onReply(c)} style={({ pressed }) => pressed && styles.dim}>
            <Text variant="caption" tone="secondary" style={styles.bold}>
              Trả lời
            </Text>
          </Pressable>
        </View>
      </View>
      {/* nhấn: chỉ sáng lên, không phóng to */}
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

// ---------------------------------------------------------------------------
// Luồng: bình luận gốc + phản hồi phân trang 5/lần
// ---------------------------------------------------------------------------
function Thread({
  root,
  replies,
  shown,
  onShowMore,
  onHide,
  onReply,
  onOpenUser,
}: {
  root: Comment;
  replies: Comment[];
  shown: number;
  onShowMore: () => void;
  onHide: () => void;
  onReply: (c: Comment) => void;
  onOpenUser: (id: string) => void;
}) {
  const visible = replies.slice(0, shown);
  const remaining = replies.length - visible.length;

  return (
    <View>
      <CommentItem c={root} onReply={onReply} onOpenUser={onOpenUser} />
      {visible.map((r) => (
        <CommentItem key={r.id} c={r} isReply onReply={onReply} onOpenUser={onOpenUser} />
      ))}
      {replies.length > 0 && (
        <Pressable
          accessibilityRole="button"
          hitSlop={6}
          onPress={() => {
            haptic.select();
            if (remaining > 0) onShowMore();
            else onHide();
          }}
          style={({ pressed }) => [styles.more, pressed && styles.dim]}
        >
          <View style={styles.moreLine} />
          <Text variant="caption" tone="secondary" style={styles.bold}>
            {remaining > 0 ? (shown === 0 ? `Xem ${replies.length} phản hồi` : `Xem thêm ${remaining} phản hồi`) : 'Ẩn'}
          </Text>
          <Ionicons name={remaining > 0 ? 'chevron-down' : 'chevron-up'} size={14} color={colors.textSecondary} />
        </Pressable>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Bảng bình luận
// ---------------------------------------------------------------------------
export type CommentsPanelProps = {
  videoId: string;
  height: number;
  progress?: SharedValue<number>;
  onClose: () => void;
  /** "sheet" = bảng trượt từ dưới (dọc) · "side" = cột bên phải khi xem ngang (docs/design/03 mục C) */
  variant?: 'sheet' | 'side';
  /**
   * Chế độ "side" nằm trong lớp xoay 90° (bàn phím iOS vẫn bật theo chiều dọc) → không gõ tại chỗ:
   * bấm viết/trả lời gọi onCompose (thoát toàn màn hình rồi mở bình luận dọc).
   */
  onCompose?: () => void;
};

/** Bảng bình luận dưới video đã thu nhỏ. Đóng: ✕, kéo xuống bất kỳ đâu, hoặc chạm vùng video. */
export function CommentsPanel({ videoId, height, progress, onClose, variant = 'sheet', onCompose }: CommentsPanelProps) {
  const side = variant === 'side';
  const insets = useSafeAreaInsets();
  const all = useAppStore((s) => s.comments);
  const users = useAppStore((s) => s.users);
  const me = useAppStore((s) => s.users[s.meId]);
  const total = useAppStore((s) => s.videos.find((v) => v.id === videoId)?.comments ?? 0);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  /** số phản hồi đang hiện của từng luồng (0 = ẩn hết) */
  const [shown, setShown] = useState<Record<string, number>>({});
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const listOffset = useRef(0);
  const listRef = useRef<FlatList<Comment>>(null);
  const listSize = useRef({ content: 0, view: 0 });

  /*
   * Chế độ "side" nằm trong lớp xoay 90°: cuộn gốc của iOS không nhận đúng cú vuốt
   * → tự cuộn bằng tay, quy đổi trục: vuốt "lên/xuống" theo video (hệ ngang) = vuốt ngang trên màn hình thật.
   * Hệ ngang xoay 90° theo chiều kim đồng hồ: dy(ngang) = −dx(màn hình).
   */
  const rotatedScroll = useMemo(() => {
    let start = 0;
    const clamp = (y: number) => Math.max(0, Math.min(y, Math.max(0, listSize.current.content - listSize.current.view)));
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => {
        start = listOffset.current;
      },
      onPanResponderMove: (_, g) => {
        const y = clamp(start + g.dx);
        listOffset.current = y;
        listRef.current?.scrollToOffset({ offset: y, animated: false });
      },
      onPanResponderRelease: (_, g) => {
        // vuốt nhanh → trôi thêm theo đà
        const y = clamp(listOffset.current + g.vx * 250);
        listOffset.current = y;
        listRef.current?.scrollToOffset({ offset: y, animated: true });
      },
    });
  }, []);

  const { roots, repliesOf } = useMemo(() => {
    const mine = all.filter((c) => c.videoId === videoId);
    const map: Record<string, Comment[]> = {};
    for (const c of mine) if (c.parentId) (map[c.parentId] ??= []).push(c);
    return { roots: mine.filter((c) => !c.parentId), repliesOf: map };
  }, [all, videoId]);

  /** Kéo xuống ở bất kỳ đâu (khi danh sách ở đầu) để đóng; video lớn dần theo tay. */
  const pan = useMemo(() => {
    const isPullDown = (dy: number, dx: number) => dy > 8 && dy > Math.abs(dx) * 1.5 && listOffset.current <= 0;
    const release = (dy: number, vy: number) => {
      if (dy > CLOSE_DRAG || vy > 1.2) onClose();
      else if (progress) progress.value = withTiming(1, SHEET_TIMING);
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => isPullDown(g.dy, g.dx),
      onMoveShouldSetPanResponder: (_, g) => isPullDown(g.dy, g.dx),
      onPanResponderGrant: () => Keyboard.dismiss(),
      onPanResponderMove: (_, g) => {
        if (progress) progress.value = Math.min(1, Math.max(0, 1 - Math.max(0, g.dy) / height));
      },
      onPanResponderRelease: (_, g) => release(g.dy, g.vy),
      onPanResponderTerminate: (_, g) => release(g.dy, g.vy),
    });
  }, [height, onClose, progress]);

  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: progress ? (1 - progress.value) * height : 0 }] }));

  const startReply = (c: Comment) => {
    haptic.tap();
    if (side && onCompose) return onCompose();
    setReplyTo({ rootId: c.parentId ?? c.id, userId: c.userId });
    inputRef.current?.focus();
  };

  const send = () => {
    const t = text.trim();
    if (!t) return;
    haptic.success();
    if (replyTo) {
      const isDirectToRoot = all.find((c) => c.id === replyTo.rootId)?.userId === replyTo.userId;
      useAppStore.getState().addComment(videoId, t, {
        parentId: replyTo.rootId,
        replyToUserId: isDirectToRoot ? undefined : replyTo.userId,
      });
      // mở luồng đến hết để thấy ngay phản hồi vừa gửi
      const count = (repliesOf[replyTo.rootId]?.length ?? 0) + 1;
      setShown((s) => ({ ...s, [replyTo.rootId]: count }));
      setReplyTo(null);
    } else {
      useAppStore.getState().addComment(videoId, t);
    }
    setText('');
  };

  const openUser = (id: string) => {
    if (!side) onClose();
    router.push(`/user/${id}`);
  };

  return (
    <Animated.View {...(side ? {} : pan.panHandlers)} style={side ? styles.side : [styles.panel, { height }, anim]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.head}>
          {!side && <View style={styles.grabber} />}
          <Text variant="headline">{formatCount(total)} bình luận</Text>
          <IconButton icon="close" label="Đóng bình luận" onPress={onClose} style={styles.close} />
        </View>

        <View style={styles.flex} {...(side ? rotatedScroll.panHandlers : {})}>
        <FlatList
          ref={listRef}
          style={styles.flex}
          scrollEnabled={!side}
          onLayout={(e) => {
            listSize.current.view = e.nativeEvent.layout.height;
          }}
          onContentSizeChange={(_, h) => {
            listSize.current.content = h;
          }}
          data={roots}
          keyExtractor={(c) => c.id}
          extraData={shown}
          renderItem={({ item }) => (
            <Thread
              root={item}
              replies={repliesOf[item.id] ?? []}
              shown={shown[item.id] ?? 0}
              onShowMore={() => setShown((s) => ({ ...s, [item.id]: (s[item.id] ?? 0) + REPLY_PAGE }))}
              onHide={() => setShown((s) => ({ ...s, [item.id]: 0 }))}
              onReply={startReply}
              onOpenUser={openUser}
            />
          )}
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
        </View>

        {replyTo && (
          <View style={styles.replyBar}>
            <Text variant="caption" tone="secondary" style={styles.flex} numberOfLines={1}>
              Đang trả lời <Text variant="caption" style={styles.bold}>{users[replyTo.userId]?.displayName}</Text>
            </Text>
            <IconButton icon="close" label="Huỷ trả lời" size={sizes.iconSm} color={colors.textTertiary} onPress={() => setReplyTo(null)} />
          </View>
        )}

        {side && onCompose ? (
          <Pressable onPress={onCompose} accessibilityRole="button" accessibilityLabel="Viết bình luận" style={({ pressed }) => [styles.inputBar, pressed && styles.dim]}>
            <Avatar uri={me.avatar} size={sizes.avatarSm} />
            <Text variant="body" tone="tertiary" style={styles.flex}>
              Viết bình luận...
            </Text>
          </Pressable>
        ) : (
        <View style={[styles.inputBar, { paddingBottom: side ? spacing.md : Math.max(insets.bottom, spacing.md) }]}>
          <Avatar uri={me.avatar} size={sizes.avatarSm} />
          <TextInput
            ref={inputRef}
            value={text}
            onChangeText={setText}
            placeholder={replyTo ? `Trả lời ${users[replyTo.userId]?.displayName}...` : 'Thêm bình luận...'}
            placeholderTextColor={colors.textTertiary}
            style={styles.input}
            keyboardAppearance="dark"
            selectionColor={colors.accent}
            returnKeyType="send"
            onSubmitEditing={send}
          />
          <IconButton icon="arrow-up-circle" label="Gửi" size={sizes.iconLg} color={text.trim() ? colors.accent : colors.textTertiary} onPress={send} />
        </View>
        )}
      </KeyboardAvoidingView>
    </Animated.View>
  );
}

const REPLY_INDENT = sizes.avatarSm + 4 + spacing.md;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '600' },
  dim: { opacity: 0.6 },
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
  side: { flex: 1, backgroundColor: colors.surface },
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
  item: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  replyItem: { paddingLeft: spacing.lg + REPLY_INDENT, paddingVertical: spacing.xs },
  body: { flex: 1, gap: spacing.xxs },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.xxs },
  like: { alignItems: 'center', minWidth: sizes.hitSlop - 12 },
  likeIcon: { width: 30, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  likeIconPressed: { backgroundColor: colors.pressGlow },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.lg + REPLY_INDENT,
    paddingVertical: spacing.sm,
    minHeight: 36,
  },
  moreLine: { width: 24, height: StyleSheet.hairlineWidth, backgroundColor: colors.textTertiary },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    backgroundColor: colors.surfaceRaised,
  },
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
