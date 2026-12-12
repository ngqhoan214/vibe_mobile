export type User = {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  bio: string;
  verified?: boolean;
  followers: number;
  following: number;
  likes: number;
};

export type Video = {
  id: string;
  userId: string;
  /** URL (string) hoặc file đóng gói trong app (`require(...)` → number) */
  uri: string | number;
  /** ảnh bìa; để trống → tự tạo từ khung hình video (useVideoThumbnail) */
  thumbnail?: string;
  /** kích thước hiển thị gốc (px) — để biết video ngang/dọc */
  width?: number;
  height?: number;
  caption: string;
  hashtags: string[];
  sound: string;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  createdAt: string;
};

export type Comment = {
  id: string;
  videoId: string;
  userId: string;
  text: string;
  /** id bình luận gốc nếu đây là phản hồi (luồng 2 tầng) */
  parentId?: string;
  /** người được trả lời trực tiếp (khi trả lời một phản hồi) */
  replyToUserId?: string;
  likes: number;
  createdAt: string;
};

export type NotificationKind = 'like' | 'comment' | 'follow' | 'mention';

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  userId: string;
  videoId?: string;
  text?: string;
  createdAt: string;
  read: boolean;
};
