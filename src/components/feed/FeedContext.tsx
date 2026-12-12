import { createContext, useContext } from 'react';
import { Easing, SharedValue } from 'react-native-reanimated';
import { motion } from '@/theme';

/** Mở/đóng bảng bình luận: timing + easing, không nảy. */
export const SHEET_TIMING = { duration: motion.sheet, easing: Easing.out(Easing.cubic) };
/** xoay + phóng to video sang toàn màn hình ngang: một chuyển động liền, êm hai đầu */
export const ROTATE_TIMING = { duration: motion.slow, easing: Easing.inOut(Easing.cubic) };

export type CommentGeometry = {
  /** bề rộng feed (để giữ video đúng toạ độ màn hình khi bị clip) */
  width: number;
  scale: number;
  translateY: number;
  panelHeight: number;
  /** khung nhìn video sau khi cắt (inset so với toàn màn hình) */
  clipTop: number;
  clipBottom: number;
  clipSide: number;
};

export type FeedContextValue = {
  /** id video đang mở bình luận (null = đóng) */
  commentsFor: string | null;
  openComments: (videoId: string) => void;
  closeComments: () => void;
  /** video đang phát đã hết (tự cuộn sang video kế) */
  onVideoEnded: () => void;
  /**
   * Trang nhà sáng tạo kéo theo tay (docs/design/03 mục A):
   * creatorX: 0 = đóng, −width = mở hẳn. Cập nhật trực tiếp khi kéo → mượt 60/120 fps.
   */
  creatorX: SharedValue<number>;
  creatorOpen: boolean;
  /** thả tay / bấm: trượt nốt về trạng thái mở hoặc đóng */
  settleCreator: (open: boolean) => void;
  /** video đang xem toàn màn hình ngang (xoay khung video 90°, docs/design/03 mục C) */
  fullscreenFor: string | null;
  setFullscreen: (videoId: string | null) => void;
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
