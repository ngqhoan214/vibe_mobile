import { create } from 'zustand';
import * as mock from '@/data/mock';
import { Comment, User, Video } from '@/types';

type State = {
  meId: string;
  users: Record<string, User>;
  videos: Video[];
  comments: Comment[];
  liked: Record<string, boolean>;
  saved: Record<string, boolean>;
  following: Record<string, boolean>;
  likedComments: Record<string, boolean>;
  recentSearches: string[];
  /** hết video tự chuyển sang video kế */
  autoScroll: boolean;
};

type Actions = {
  toggleLike: (videoId: string) => void;
  toggleSave: (videoId: string) => void;
  toggleFollow: (userId: string) => void;
  addComment: (videoId: string, text: string, opts?: { parentId?: string; replyToUserId?: string }) => Comment;
  setAutoScroll: (v: boolean) => void;
  publishVideo: (input: { uri: string; thumbnail?: string; caption: string; width?: number; height?: number }) => Video;
  toggleCommentLike: (commentId: string) => void;
  addRecent: (q: string) => void;
  removeRecent: (q: string) => void;
  clearRecent: () => void;
};

const MAX_RECENT = 10;

const TAG_RE = /#([\p{L}\p{N}_]+)/gu;
const extractTags = (s: string) => Array.from(s.matchAll(TAG_RE), (m) => m[1].toLowerCase());

export const useAppStore = create<State & Actions>((set, get) => ({
  meId: mock.ME_ID,
  users: Object.fromEntries(mock.users.map((u) => [u.id, u])),
  videos: mock.videos,
  comments: mock.comments,
  liked: {},
  saved: {},
  following: { u1: true, u3: true },
  likedComments: {},
  recentSearches: ['hoàng hôn', '#dance'],
  autoScroll: true,

  setAutoScroll: (autoScroll) => set({ autoScroll }),

  toggleCommentLike: (id) => set((s) => ({ likedComments: { ...s.likedComments, [id]: !s.likedComments[id] } })),
  addRecent: (q) =>
    set((s) => {
      const t = q.trim();
      if (!t) return {};
      return { recentSearches: [t, ...s.recentSearches.filter((x) => x !== t)].slice(0, MAX_RECENT) };
    }),
  removeRecent: (q) => set((s) => ({ recentSearches: s.recentSearches.filter((x) => x !== q) })),
  clearRecent: () => set({ recentSearches: [] }),

  toggleLike: (id) => set((s) => ({ liked: { ...s.liked, [id]: !s.liked[id] } })),
  toggleSave: (id) => set((s) => ({ saved: { ...s.saved, [id]: !s.saved[id] } })),
  toggleFollow: (id) => set((s) => ({ following: { ...s.following, [id]: !s.following[id] } })),

  addComment: (videoId, text, opts) => {
    const c: Comment = {
      id: `c_${Date.now()}`,
      videoId,
      userId: get().meId,
      text,
      parentId: opts?.parentId,
      replyToUserId: opts?.replyToUserId,
      likes: 0,
      createdAt: new Date().toISOString(),
    };
    set((s) => ({
      // bình luận gốc mới lên đầu; phản hồi nối cuối luồng (cũ → mới)
      comments: c.parentId ? [...s.comments, c] : [c, ...s.comments],
      videos: s.videos.map((v) => (v.id === videoId ? { ...v, comments: v.comments + 1 } : v)),
    }));
    return c;
  },

  publishVideo: ({ uri, thumbnail, caption, width, height }) => {
    const video: Video = {
      id: `v_${Date.now()}`,
      userId: get().meId,
      uri,
      width,
      height,
      thumbnail: thumbnail ?? '',
      caption: caption.replace(TAG_RE, '').trim(),
      hashtags: extractTags(caption),
      sound: 'Âm thanh gốc — Bạn',
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      createdAt: new Date().toISOString(),
    };
    set((s) => ({ videos: [video, ...s.videos] }));
    return video;
  },
}));

/** Số liệu hiển thị có cộng thêm tương tác của chính người dùng. */
export const likeCount = (v: Video, liked: boolean) => v.likes + (liked ? 1 : 0);
export const saveCount = (v: Video, saved: boolean) => v.saves + (saved ? 1 : 0);
