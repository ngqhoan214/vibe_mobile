import { AppNotification, Comment, User, Video } from '@/types';
import { LOCAL_VIDEOS } from './localVideos';

/**
 * Dữ liệu mẫu cho giai đoạn 1 (MVP). Giai đoạn 2 thay bằng API thật qua `src/services`.
 *
 * VIDEO: lấy từ thư mục `assets/videos/` (xem docs/VIDEOS.md).
 *   Thả file .mp4/.mov vào đó → chạy `npm run videos` → app tự nhận.
 *   Mỗi file = 1 bài đăng; thông tin (tác giả, chú thích, hashtag...) lấy lần lượt từ POST_META.
 *   Ảnh bìa tự tạo từ khung hình video (src/lib/useVideoThumbnail.ts).
 */
const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const avatar = (n: number) => `https://i.pravatar.cc/300?img=${n}`;

export const ME_ID = 'u_me';

export const users: User[] = [
  { id: ME_ID, username: 'ban', displayName: 'Bạn', avatar: avatar(12), bio: 'Đây là hồ sơ của bạn ✨', followers: 128, following: 87, likes: 2048 },
  { id: 'u1', username: 'linh.travel', displayName: 'Linh Phiêu Lưu', avatar: avatar(5), bio: 'Đi khắp Việt Nam 🇻🇳 · Food & travel', verified: true, followers: 1_240_000, following: 312, likes: 28_400_000 },
  { id: 'u2', username: 'minh.dev', displayName: 'Minh Code Dạo', avatar: avatar(13), bio: 'Lập trình viên · mẹo công nghệ mỗi ngày', followers: 85_300, following: 120, likes: 940_000 },
  { id: 'u3', username: 'an.cooking', displayName: 'Bếp Nhà An', avatar: avatar(9), bio: 'Nấu ăn đơn giản cho người bận rộn 🍜', verified: true, followers: 512_000, following: 45, likes: 9_100_000 },
  { id: 'u4', username: 'khoa.film', displayName: 'Khoa Films', avatar: avatar(15), bio: 'Kể chuyện bằng khung hình 🎬', followers: 33_900, following: 210, likes: 410_000 },
  { id: 'u5', username: 'mai.dance', displayName: 'Mai Nhảy', avatar: avatar(16), bio: 'Dance cover · choreo', followers: 2_030_000, following: 98, likes: 51_000_000 },
];

type PostMeta = Pick<Video, 'userId' | 'caption' | 'hashtags' | 'sound' | 'likes'> & { hoursAgo: number };

/** Thông tin bài đăng gán lần lượt cho từng video trong assets/videos/ (đủ cho 10 video, quá thì quay vòng). */
const POST_META: PostMeta[] = [
  { userId: 'u1', caption: 'Khoảnh khắc cuối tuần 🔥', hashtags: ['xuhuong', 'vietnam', 'travel'], sound: 'Nhạc nền gốc — Linh Phiêu Lưu', likes: 182_000, hoursAgo: 3 },
  { userId: 'u5', caption: 'Thử thách mới, bạn dám không? 💃', hashtags: ['dance', 'challenge', 'xuhuong'], sound: 'Chill Beat Vol.2', likes: 1_420_000, hoursAgo: 6 },
  { userId: 'u3', caption: 'Xem đến cuối nhé 😂', hashtags: ['funny', 'vietnam'], sound: 'Âm thanh gốc — Bếp Nhà An', likes: 96_000, hoursAgo: 10 },
  { userId: 'u2', caption: 'Mẹo nhỏ mỗi ngày 💡', hashtags: ['tips', 'tech'], sound: 'Lo-fi Coding', likes: 41_200, hoursAgo: 20 },
  { userId: 'u4', caption: 'Behind the scenes 🎥', hashtags: ['film', 'bts'], sound: 'Cinematic Pulse', likes: 12_800, hoursAgo: 30 },
  { userId: 'u1', caption: 'Đi đâu cũng được, miễn là đi 😍', hashtags: ['travel', 'roadtrip'], sound: 'Road Trip Anthem', likes: 640_000, hoursAgo: 48 },
  { userId: 'u5', caption: 'Choreo mới ra lò 🤖', hashtags: ['dance', 'xuhuong'], sound: 'Neon Nights', likes: 2_900_000, hoursAgo: 72 },
  { userId: 'u4', caption: 'Màu phim này đỉnh thật 🎨', hashtags: ['film', 'color'], sound: 'Âm thanh gốc — Khoa Films', likes: 77_000, hoursAgo: 96 },
  { userId: 'u2', caption: 'Setup góc làm việc 💻', hashtags: ['tech', 'setup'], sound: 'Synthwave Dreams', likes: 230_000, hoursAgo: 120 },
  { userId: 'u3', caption: 'Món ngon 10 phút 🍜', hashtags: ['cooking', 'food'], sound: 'Dreamy Piano', likes: 58_000, hoursAgo: 150 },
];

export const videos: Video[] = LOCAL_VIDEOS.map((clip, i) => {
  const m = POST_META[i % POST_META.length];
  return {
    id: `v${i + 1}`,
    userId: m.userId,
    uri: clip.source,
    width: clip.width,
    height: clip.height,
    caption: m.caption,
    hashtags: m.hashtags,
    sound: m.sound,
    likes: m.likes,
    comments: Math.round(m.likes / 37),
    shares: Math.round(m.likes / 90),
    saves: Math.round(m.likes / 25),
    createdAt: ago(m.hoursAgo),
  };
});

/** id video thứ i (quay vòng) — để thông báo mẫu luôn trỏ tới video có thật */
const vid = (i: number) => videos[i % Math.max(1, videos.length)]?.id;

const commentTexts = [
  'Đỉnh quá trời luôn 😍',
  'Xem đi xem lại 10 lần rồi',
  'Cho mình xin tên bài nhạc với ạ',
  'Ai xem năm 2026 điểm danh 🙋',
  'Quá chất lượng, follow ngay!',
  'Hay thật sự 👏👏',
  'Nhạc nền tên gì vậy mọi người?',
  'Góc quay xịn ghê',
  'Lưu lại để xem sau',
  'Cười xỉu 🤣',
  'Ai xem lúc nửa đêm giống mình không',
  'Tag đứa bạn thân vào xem nè',
  'Video chất lượng quá',
  'Đợi phần 2 nha bạn ơi',
];

const replyTexts = [
  'Chuẩn luôn!',
  'Mình cũng nghĩ vậy 😆',
  'Bài này là “Chill Beat” đó bạn',
  'Có mình nè 🙋‍♀️',
  'Đồng ý 100%',
  'Hahaha',
  'Xem lại lần nữa thấy hay hơn',
  'Follow rồi nha',
  'Ai đi ngang qua thả tim giùm',
  'Tuyệt vời',
  'Quá đỉnh luôn',
  'Cảm ơn bạn nhé!',
];

const otherUser = (n: number) => users[1 + (n % (users.length - 1))].id;

/** Bình luận gốc (8–11 mỗi video) + phản hồi mẫu: bình luận đầu có 12 phản hồi, bình luận thứ 3 có 3. */
export const comments: Comment[] = videos.flatMap((video, vi) => {
  const roots: Comment[] = commentTexts.slice(0, 8 + (vi % 4)).map((text, ci) => ({
    id: `c_${video.id}_${ci}`,
    videoId: video.id,
    userId: otherUser(vi + ci),
    text,
    likes: (ci + 1) * 37 * (vi + 1),
    createdAt: ago(ci + vi + 10),
  }));
  const replies = (root: Comment, count: number): Comment[] =>
    Array.from({ length: count }, (_, ri) => ({
      id: `${root.id}_r${ri}`,
      videoId: video.id,
      userId: otherUser(vi + ri + 2),
      parentId: root.id,
      replyToUserId: ri % 4 === 3 ? otherUser(vi + ri + 1) : undefined,
      text: replyTexts[ri % replyTexts.length],
      likes: (ri * 7) % 23,
      createdAt: ago(9 - ri * 0.5),
    }));
  return [...roots, ...replies(roots[0], 12), ...(roots[2] ? replies(roots[2], 3) : [])];
});

export const notifications: AppNotification[] = [
  { id: 'n1', kind: 'like', userId: 'u5', videoId: vid(1), createdAt: ago(0.2), read: false },
  { id: 'n2', kind: 'follow', userId: 'u1', createdAt: ago(1), read: false },
  { id: 'n3', kind: 'comment', userId: 'u3', videoId: vid(2), text: 'Video này hay lắm!', createdAt: ago(3), read: false },
  { id: 'n4', kind: 'mention', userId: 'u2', videoId: vid(0), text: 'nhắc đến bạn trong một bình luận', createdAt: ago(8), read: true },
  { id: 'n5', kind: 'like', userId: 'u4', videoId: vid(1), createdAt: ago(26), read: true },
  { id: 'n6', kind: 'follow', userId: 'u3', createdAt: ago(50), read: true },
];

export const trendingTags = ['xuhuong', 'travel', 'dance', 'cooking', 'tech', 'film', 'funny', 'vietnam'];
