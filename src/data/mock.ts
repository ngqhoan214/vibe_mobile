import { AppNotification, Comment, User, Video } from '@/types';

/**
 * Dữ liệu mẫu cho giai đoạn 1 (MVP). Giai đoạn 2 thay bằng API thật qua `src/services`.
 * Video mẫu: các file công khai đã kiểm tra còn truy cập được (12/2026).
 * (Bucket gtv-videos-bucket của Google đã trả 403 — không dùng nữa.)
 * Ảnh bìa: picsum.photos theo seed (ảnh ngẫu nhiên cố định).
 */
const TV = 'https://test-videos.co.uk/vids';
const MDN = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos';
const CLIPS = {
  bunny: `${TV}/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_5MB.mp4`,
  jellyfish: `${TV}/jellyfish/mp4/h264/720/Jellyfish_720_10s_5MB.mp4`,
  sintel: `${TV}/sintel/mp4/h264/720/Sintel_720_10s_5MB.mp4`,
  flower: `${MDN}/flower.mp4`,
  friday: `${MDN}/friday.mp4`,
  pixabay: 'https://cdn.pixabay.com/video/2023/10/12/184734-873923034_large.mp4',
} as const;
type Clip = keyof typeof CLIPS;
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

const v = (id: string, userId: string, clip: Clip, caption: string, hashtags: string[], sound: string, likes: number, hoursAgo: number): Video => ({
  id,
  userId,
  uri: CLIPS[clip],
  thumbnail: `https://picsum.photos/seed/vibe-${id}/540/960`,
  caption,
  hashtags,
  sound,
  likes,
  comments: Math.round(likes / 37),
  shares: Math.round(likes / 90),
  saves: Math.round(likes / 25),
  createdAt: ago(hoursAgo),
});

export const videos: Video[] = [
  v('v1', 'u1', 'pixabay', 'Hoàng hôn rực lửa cuối tuần 🔥', ['travel', 'sunset', 'vietnam'], 'Nhạc nền gốc — Linh Phiêu Lưu', 182_000, 3),
  v('v2', 'u5', 'friday', 'Thử thách tốc độ, bạn dám không? 🏎️', ['challenge', 'xuhuong'], 'Chill Beat Vol.2', 1_420_000, 6),
  v('v3', 'u3', 'flower', 'Hoa nở trong bếp nhà mình 🌸', ['cooking', 'funny'], 'Âm thanh gốc — Bếp Nhà An', 96_000, 10),
  v('v4', 'u2', 'jellyfish', 'Màn hình chờ đẹp nhất năm 💻', ['tech', 'tips', 'remote'], 'Lo-fi Coding', 41_200, 20),
  v('v5', 'u4', 'sintel', 'Behind the scenes buổi quay hôm qua 🎥', ['film', 'bts'], 'Cinematic Pulse', 12_800, 30),
  v('v6', 'u1', 'jellyfish', 'Lặn biển Côn Đảo mùa này 😍', ['travel', 'condao', 'roadtrip'], 'Ocean Anthem', 640_000, 48),
  v('v7', 'u5', 'bunny', 'Khi hoạt hình gặp dance 🤖', ['dance', 'animation', 'xuhuong'], 'Neon Nights', 2_900_000, 72),
  v('v8', 'u4', 'sintel', 'Phân tích màu sắc trong phim hoạt hình 🎨', ['film', 'animation'], 'Âm thanh gốc — Khoa Films', 77_000, 96),
  v('v9', 'u2', 'bunny', 'Render 3D bằng phần mềm miễn phí 🐰', ['tech', 'blender', '3d'], 'Synthwave Dreams', 230_000, 120),
  v('v10', 'u3', 'flower', 'Ý tưởng decor bếp siêu lạ 🌼', ['home', 'decor'], 'Dreamy Piano', 58_000, 150),
];

const commentTexts = [
  'Đỉnh quá trời luôn 😍',
  'Xem đi xem lại 10 lần rồi',
  'Cho mình xin tên bài nhạc với ạ',
  'Ai xem năm 2026 điểm danh 🙋',
  'Quá chất lượng, follow ngay!',
  'Hay thật sự 👏👏',
];

export const comments: Comment[] = videos.flatMap((video, vi) =>
  commentTexts.slice(0, 3 + (vi % 4)).map((text, ci) => ({
    id: `c_${video.id}_${ci}`,
    videoId: video.id,
    userId: users[1 + ((vi + ci) % (users.length - 1))].id,
    text,
    likes: (ci + 1) * 37 * (vi + 1),
    createdAt: ago(ci + vi + 1),
  })),
);

export const notifications: AppNotification[] = [
  { id: 'n1', kind: 'like', userId: 'u5', videoId: 'v2', createdAt: ago(0.2), read: false },
  { id: 'n2', kind: 'follow', userId: 'u1', createdAt: ago(1), read: false },
  { id: 'n3', kind: 'comment', userId: 'u3', videoId: 'v3', text: 'Công thức này ngon lắm!', createdAt: ago(3), read: false },
  { id: 'n4', kind: 'mention', userId: 'u2', videoId: 'v4', text: 'nhắc đến bạn trong một bình luận', createdAt: ago(8), read: true },
  { id: 'n5', kind: 'like', userId: 'u4', videoId: 'v5', createdAt: ago(26), read: true },
  { id: 'n6', kind: 'follow', userId: 'u3', createdAt: ago(50), read: true },
];

export const trendingTags = ['xuhuong', 'travel', 'dance', 'cooking', 'tech', 'film', 'funny', 'vietnam'];
