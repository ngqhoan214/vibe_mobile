import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Share, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { Avatar, ScalePressable, Text } from '@/components/ui';
import { formatCount } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { likeCount, saveCount, useAppStore } from '@/store/useAppStore';
import { colors, motion, radius, sizes, spacing } from '@/theme';
import { Video } from '@/types';

type RailButtonProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  count: string;
  color?: string;
  onPress: () => void;
};

function RailButton({ icon, label, count, color = colors.text, onPress }: RailButtonProps) {
  const s = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.btn}
      onPress={() => {
        s.value = withSequence(withSpring(1.25, motion.spring), withSpring(1, motion.spring));
        onPress();
      }}
    >
      <Animated.View style={anim}>
        <Ionicons name={icon} size={sizes.actionRailIcon} color={color} style={styles.iconShadow} />
      </Animated.View>
      <Text variant="micro" overlay>
        {count}
      </Text>
    </ScalePressable>
  );
}

export function ActionRail({ video }: { video: Video }) {
  const author = useAppStore((s) => s.users[video.userId]);
  const meId = useAppStore((s) => s.meId);
  const liked = useAppStore((s) => !!s.liked[video.id]);
  const saved = useAppStore((s) => !!s.saved[video.id]);
  const following = useAppStore((s) => !!s.following[video.userId]);
  const { toggleLike, toggleSave, toggleFollow } = useAppStore.getState();

  return (
    <View style={styles.rail}>
      <View style={styles.avatarWrap}>
        <ScalePressable accessibilityLabel={`Hồ sơ ${author.displayName}`} onPress={() => router.push(`/user/${author.id}`)}>
          <Avatar uri={author.avatar} size={sizes.avatar + 4} ring />
        </ScalePressable>
        {!following && author.id !== meId && (
          <ScalePressable
            accessibilityLabel={`Theo dõi ${author.displayName}`}
            style={styles.follow}
            onPress={() => {
              haptic.success();
              toggleFollow(author.id);
            }}
          >
            <Ionicons name="add" size={14} color={colors.textOnAccent} />
          </ScalePressable>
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
        onPress={() => router.push(`/comments/${video.id}`)}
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
          Share.share({ message: `${video.caption} — xem trên Vibe`, url: video.uri });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { alignItems: 'center', gap: spacing.lg },
  avatarWrap: { alignItems: 'center', marginBottom: spacing.sm },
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
  btn: { alignItems: 'center', gap: spacing.xxs, minWidth: sizes.hitSlop },
  iconShadow: { textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
});
