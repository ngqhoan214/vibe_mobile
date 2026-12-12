import { createContext, useContext } from 'react';
import { Easing, SharedValue } from 'react-native-reanimated';
import { motion } from '@/theme';

/** Mở/đóng bảng bình luận: timing + easing, không nảy. */
export const SHEET_TIMING = { duration: motion.sheet, easing: Easing.out(Easing.cubic) };

export type CommentGeometry = { scale: number; translateY: number; panelHeight: number };

export type FeedContextValue = {
  /** id video đang mở bình luận (null = đóng) */
  commentsFor: string | null;
  openComments: (videoId: string) => void;
  closeComments: () => void;
  /** 0 = bình thường, 1 = video thu nhỏ + bảng bình luận mở */
  progress: SharedValue<number>;
  geometry: CommentGeometry;
};

export const FeedContext = createContext<FeedContextValue | null>(null);

export function useFeed() {
  const ctx = useContext(FeedContext);
  if (!ctx) throw new Error('useFeed phải dùng bên trong <VideoFeed>');
  return ctx;
}
