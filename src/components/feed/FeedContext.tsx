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
  /**
   * Cột bình luận khi xem ngang. Render ở VideoFeed (NGOÀI FlatList video): FlatList lồng trong FlatList
   * cùng chiều bị React Native thay ScrollView bằng View → không cuộn được.
   */
  fsComments: boolean;
  setFsComments: (open: boolean) => void;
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

/** bề rộng cột bình luận khi xem ngang: ~38% màn hình, tối thiểu 320pt, tối đa 45% */
export const landscapeCommentsWidth = (screenW: number) => Math.min(screenW * 0.45, Math.max(320, screenW * 0.38));
