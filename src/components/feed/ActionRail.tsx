import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { Avatar, Text } from '@/components/ui';
import { formatCount } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { db } from '@/services/db';
import { likeCount, saveCount, useAppStore } from '@/store/useAppStore';
import { colors, radius, sizes, spacing } from '@/theme';
import { Video } from '@/types';
import { useFeed } from './FeedContext';

/** Bề rộng cố định của cột hành động — VideoItem dùng để chừa chỗ cho chú thích. */
export const RAIL_WIDTH = 52;
const ICON_BOX = 48;

type RailButtonProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  count: string;
  color?: string;
  onPress: () => void;
};

/**
 * Nút trên cột hành động: khi nhấn chỉ SÁNG LÊN (quầng sáng phía sau icon),
 * KHÔNG phóng to/thu nhỏ — kích thước cố định để không bao giờ bị cắt/vỡ bố cục.
 */
function RailButton({ icon, label, count, color = colors.text, onPress }: RailButtonProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} style={styles.btn} onPress={onPress}>
      {({ pressed }) => (
        <>
          <View style={[styles.iconBox, pressed && styles.iconBoxPressed]}>
            <Ionicons
              name={icon}
              size={sizes.actionRailIcon}
              color={color}
              style={[styles.iconShadow, pressed && styles.iconGlow]}
            />
          </View>
          <Text variant="micro" overlay>
            {count}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function ActionRail({ video }: { video: Video }) {
  const author = useAppStore((s) => s.users[video.userId]);
  const meId = useAppStore((s) => s.meId);
  const liked = useAppStore((s) => !!s.liked[video.id]);
  const saved = useAppStore((s) => !!s.saved[video.id]);
  const following = useAppStore((s) => !!s.following[video.userId]);
  const { toggleLike, toggleSave, toggleFollow } = useAppStore.getState();
  const { openComments, settleCreator } = useFeed();

  return (
    <View style={styles.rail}>
      <View style={styles.avatarWrap}>
        <Pressable
          accessibilityLabel={`Hồ sơ ${author.displayName}`}
          onPress={() => settleCreator(true)}
          style={({ pressed }) => pressed && styles.dim}
        >
          <Avatar uri={author.avatar} size={sizes.avatar + 4} ring />
        </Pressable>
        {!following && author.id !== meId && (
          <Pressable
            accessibilityLabel={`Theo dõi ${author.displayName}`}
            hitSlop={10}
            style={({ pressed }) => [styles.follow, pressed && styles.followPressed]}
            onPress={() => {
              haptic.success();
              toggleFollow(author.id);
            }}
          >
            <Ionicons name="add" size={14} color={colors.textOnAccent} />
          </Pressable>
        )}
      </View>

      <RailButton
        icon={liked ? 'heart' : 'heart-outline'}
        label={liked ? 'Bỏ thích' : 'Thích'}
        color={liked ? colors.like : colors.text}
        count={formatCount(likeCount(video, liked))}
        onPress={() => {
          haptic.press();
          toggleLike(video.id);
        }}
      />
      <RailButton
        icon="chatbubble-ellipses-outline"
        label="Bình luận"
        count={formatCount(video.comments)}
        onPress={() => {
          haptic.tap();
          openComments(video.id);
        }}
      />
      <RailButton
        icon={saved ? 'bookmark' : 'bookmark-outline'}
        label={saved ? 'Bỏ lưu' : 'Lưu'}
        color={saved ? colors.warning : colors.text}
        count={formatCount(saveCount(video, saved))}
        onPress={() => {
          haptic.tap();
          toggleSave(video.id);
        }}
      />
      <RailButton
        icon="arrow-redo-outline"
        label="Chia sẻ"
        count={formatCount(video.shares)}
        onPress={() => {
          haptic.tap();
          db.logEvent('share', video.id);
          Share.share(
            typeof video.uri === 'string'
              ? { message: `${video.caption} — xem trên Vibe`, url: video.uri }
              : { message: `${video.caption} — xem trên Vibe` },
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { alignItems: 'center', gap: spacing.md, width: RAIL_WIDTH },
  avatarWrap: { alignItems: 'center', marginBottom: spacing.md },
  dim: { opacity: 0.7 },
  followPressed: { backgroundColor: colors.accent },
  follow: {
    position: 'absolute',
    bottom: -10,
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    backgroundColor: colors.like,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btn: { alignItems: 'center', gap: spacing.xxs, width: RAIL_WIDTH },
  // khung icon cố định — trạng thái nhấn chỉ đổi nền/quầng sáng, không đổi kích thước
  iconBox: {
    width: ICON_BOX,
    height: ICON_BOX,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxPressed: { backgroundColor: colors.pressGlow },
  iconShadow: { textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  iconGlow: { textShadowColor: colors.glow, textShadowRadius: 14, textShadowOffset: { width: 0, height: 0 } },
});
