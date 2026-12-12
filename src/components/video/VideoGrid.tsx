import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ReactElement } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ScalePressable, Text } from '@/components/ui';
import { formatCount } from '@/lib/format';
import { colors, gradients, radius, spacing } from '@/theme';
import { Video } from '@/types';

export type VideoGridProps = {
  videos: Video[];
  columns?: number;
  header?: ReactElement;
  empty?: ReactElement;
  /** nguồn danh sách để màn hình xem video cuộn tiếp trong cùng danh sách */
  source?: string;
  bottomPadding?: number;
};

const GAP = spacing.xxs;

/** Lưới thumbnail video — dùng chung cho Khám phá & Hồ sơ. */
export function VideoGrid({ videos, columns = 3, header, empty, source = 'all', bottomPadding = 0 }: VideoGridProps) {
  const { width } = useWindowDimensions();
  const w = (width - GAP * (columns - 1)) / columns;
  const h = w * (16 / 11);

  return (
    <FlatList
      data={videos}
      key={columns}
      numColumns={columns}
      keyExtractor={(v) => v.id}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      columnWrapperStyle={columns > 1 ? { gap: GAP } : undefined}
      contentContainerStyle={{ gap: GAP, paddingBottom: bottomPadding }}
      showsVerticalScrollIndicator={false}
      keyboardDismissMode="on-drag"
      renderItem={({ item }) => (
        <ScalePressable
          scaleTo={0.97}
          accessibilityLabel={item.caption}
          onPress={() => router.push({ pathname: '/video/[id]', params: { id: item.id, source } })}
          style={{ width: w, height: h }}
        >
          <Image source={{ uri: item.thumbnail }} style={styles.img} contentFit="cover" transition={150} />
          <LinearGradient colors={gradients.videoBottom} style={styles.shade} />
          <View style={styles.stat}>
            <Ionicons name="play-outline" size={12} color={colors.text} />
            <Text variant="micro" overlay>
              {formatCount(item.likes * 7)}
            </Text>
          </View>
        </ScalePressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  img: { flex: 1, backgroundColor: colors.surfaceRaised, borderRadius: radius.sm / 2 },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '40%' },
  stat: { position: 'absolute', left: spacing.xs, bottom: spacing.xs, flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
});
