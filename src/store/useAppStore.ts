import { create } from 'zustand';
import * as mock from '@/data/mock';
import { db, publicVideoUrl, RemoteState } from '@/services/db';
import { useUploadStore } from '@/store/useUploadStore';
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
  publishVideo: (input: { uri: string; mime?: string; thumbnail?: string; caption: string; width?: number; height?: number }) => Video;
  toggleCommentLike: (commentId: string) => void;
  addRecent: (q: string) => void;
  removeRecent: (q: string) => void;
  clearRecent: () => void;
  /** ghi đè trạng thái bằng dữ liệu từ database khi mở app */
  hydrate: (r: RemoteState) => void;
  /** thêm video mới đăng trên máy chủ (mở app / quay lại foreground) */
  mergeRemoteVideos: (r: Pick<RemoteState, 'uid' | 'videos' | 'profiles'>) => void;
};

const MAX_RECENT = 10;

const TAG_RE = /#([\p{L}\p{N}_]+)/gu;
const extractTags = (s: string) => Array.from(s.matchAll(TAG_RE), (m) => m[1].toLowerCase());

/** Hồ sơ người dùng thật (chưa có trong dữ liệu mẫu) → User của app. */
function withProfiles(users: Record<string, User>, profiles: RemoteState['profiles']) {
  const out = { ...users };
  profiles.forEach((p) => {
    out[p.id] ??= {
      id: p.id,
      username: p.username ?? p.id.slice(0, 8),
      displayName: p.display_name ?? 'Người dùng',
      avatar: p.avatar_url ?? '',
      bio: p.bio ?? '',
      followers: 0,
      following: 0,
      likes: 0,
    };
  });
  return out;
}

/** Video trên máy chủ chưa có trong danh sách → Video của app (phát bằng URL công khai). */
function newRemoteVideos(known: Video[], rows: RemoteState['videos'], userIdOf: (uid: string) => string): Video[] {
  const ids = new Set(known.map((v) => v.id));
  return rows
    .filter((v) => !ids.has(v.id))
    .map((v) => ({
      id: v.id,
      userId: userIdOf(v.user_id),
      uri: publicVideoUrl(v.storage_path),
      width: v.width ?? undefined,
      height: v.height ?? undefined,
      caption: v.caption,
      hashtags: v.hashtags,
      sound: v.sound,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      createdAt: v.created_at,
    }));
}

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

  setAutoScroll: (autoScroll) => {
    set({ autoScroll });
    db.setSettings({ autoScroll });
  },

  toggleCommentLike: (id) => {
    const on = !get().likedComments[id];
    set((s) => ({ likedComments: { ...s.likedComments, [id]: on } }));
    db.setCommentLike(id, on);
  },
  addRecent: (q) => {
    const t = q.trim();
    if (!t) return;
    set((s) => ({ recentSearches: [t, ...s.recentSearches.filter((x) => x !== t)].slice(0, MAX_RECENT) }));
    db.addSearch(t);
  },
  removeRecent: (q) => {
    set((s) => ({ recentSearches: s.recentSearches.filter((x) => x !== q) }));
    db.removeSearch(q);
  },
  clearRecent: () => {
    set({ recentSearches: [] });
    db.clearSearch();
  },

  toggleLike: (id) => {
    const on = !get().liked[id];
    set((s) => ({ liked: { ...s.liked, [id]: on } }));
    db.setLike(id, on);
  },
  toggleSave: (id) => {
    const on = !get().saved[id];
    set((s) => ({ saved: { ...s.saved, [id]: on } }));
    db.setSave(id, on);
  },
  toggleFollow: (id) => {
    const on = !get().following[id];
    set((s) => ({ following: { ...s.following, [id]: on } }));
    db.setFollow(id, on);
  },

  hydrate: (r) => {
    const s = get();
    if (r.fresh) {
      // người dùng mới: đẩy trạng thái mặc định lên để lần sau mở lại giống hệt
      Object.keys(s.following).forEach((id) => s.following[id] && db.setFollow(id, true));
      [...s.recentSearches].reverse().forEach((q) => db.addSearch(q));
      db.setSettings({ autoScroll: s.autoScroll });
      return;
    }
    const flags = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, true]));
    const meUid = r.uid;
    const userIdOf = (uid: string) => (uid === meUid ? s.meId : uid);

    const users = withProfiles(s.users, r.profiles);

    const known = new Set(s.comments.map((c) => c.id));
    const newComments: Comment[] = r.comments
      .filter((c) => !known.has(c.id))
      .map((c) => ({
        id: c.id,
        videoId: c.video_id,
        userId: userIdOf(c.user_id),
        text: c.text,
        parentId: c.parent_id ?? undefined,
        replyToUserId: c.reply_to_user_id ?? undefined,
        likes: 0,
        createdAt: c.created_at,
      }));
    const perVideo = new Map<string, number>();
    newComments.forEach((c) => perVideo.set(c.videoId, (perVideo.get(c.videoId) ?? 0) + 1));

    const remoteVideos = newRemoteVideos(s.videos, r.videos, userIdOf);

    set({
      users,
      liked: flags(r.liked),
      saved: flags(r.saved),
      following: flags(r.following),
      likedComments: flags(r.likedComments),
      recentSearches: r.recent,
      autoScroll: r.autoScroll ?? s.autoScroll,
      comments: [...newComments.filter((c) => !c.parentId).reverse(), ...s.comments, ...newComments.filter((c) => c.parentId)],
      videos: [...remoteVideos, ...s.videos].map((v) => (perVideo.has(v.id) ? { ...v, comments: v.comments + perVideo.get(v.id)! } : v)),
    });
  },

  mergeRemoteVideos: (r) => {
    const s = get();
    const fresh = newRemoteVideos(s.videos, r.videos, (uid) => (uid === r.uid ? s.meId : uid));
    if (!fresh.length) return;
    set({ users: withProfiles(s.users, r.profiles), videos: [...fresh, ...s.videos] });
  },

  addComment: (videoId, text, opts) => {
    const c: Comment = {
      id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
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
    db.addComment(c);
    return c;
  },

  publishVideo: ({ uri, mime, thumbnail, caption, width, height }) => {
    const video: Video = {
      id: `v_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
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
    // tải file lên kho (chạy nền, có %) rồi mới ghi bản ghi video — docs/design/06-upload-video.md
    useUploadStore.getState().start(video, uri, mime);
    return video;
  },
}));

/** Số liệu hiển thị có cộng thêm tương tác của chính người dùng. */
export const likeCount = (v: Video, liked: boolean) => v.likes + (liked ? 1 : 0);
export const saveCount = (v: Video, saved: boolean) => v.saves + (saved ? 1 : 0);
