import { AppState } from 'react-native';
import { supabase } from '@/lib/supabase';

/**
 * Lớp dữ liệu — mọi thao tác của người dùng đi qua đây (docs/design/05-database.md).
 * Màn hình / store KHÔNG gọi Supabase trực tiếp; đổi backend chỉ cần sửa file này.
 *
 * Ghi theo kiểu "hộp thư đi" (outbox): mỗi thao tác được xếp hàng, lưu xuống máy (localStorage
 * của expo-sqlite) rồi gửi lần lượt. Mất mạng / tắt app → lần mở sau gửi tiếp, không mất thao tác.
 */

type Row = Record<string, string | number | boolean | null | string[] | Record<string, unknown>>;
type Op =
  | { t: 'upsert'; table: string; row: Row; onConflict?: string; ignoreDuplicates?: boolean }
  | { t: 'insert'; table: string; row: Row }
  | { t: 'delete'; table: string; match: Row };

const OUTBOX_KEY = 'vibe.outbox.v1';
const MAX_OUTBOX = 2000;

export const dbEnabled = !!supabase;
let uid: string | null = null;
export const currentUid = () => uid;

// ---------------------------------------------------------------- phiên đăng nhập
let connecting: Promise<string | null> | null = null;

/** Lấy phiên đã lưu, chưa có thì đăng nhập ẩn danh. Trả về uid hoặc null (offline / chưa cấu hình). */
export function connect(): Promise<string | null> {
  if (!supabase) return Promise.resolve(null);
  if (uid) return Promise.resolve(uid);
  connecting ??= (async () => {
    try {
      const { data } = await supabase.auth.getSession();
      let id = data.session?.user.id ?? null;
      if (!id) {
        const res = await supabase.auth.signInAnonymously();
        if (res.error) throw res.error;
        id = res.data.user?.id ?? null;
      }
      uid = id;
      return id;
    } catch (e) {
      console.warn('[db] không kết nối được:', (e as Error).message);
      return null;
    } finally {
      connecting = null;
    }
  })();
  return connecting;
}

// ---------------------------------------------------------------- outbox
function readOutbox(): Op[] {
  try {
    return JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? '[]') as Op[];
  } catch {
    return [];
  }
}
let outbox: Op[] = dbEnabled ? readOutbox() : [];
const saveOutbox = () => localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox));

let flushing = false;
async function flush() {
  if (!supabase || flushing || !outbox.length) return;
  flushing = true;
  try {
    if (!(await connect())) return;
    while (outbox.length) {
      const op = outbox[0];
      const q = supabase.from(op.table);
      const { error } =
        op.t === 'upsert'
          ? await q.upsert(op.row, { onConflict: op.onConflict, ignoreDuplicates: op.ignoreDuplicates })
          : op.t === 'insert'
            ? await q.insert(op.row)
            : Object.keys(op.match).length
              ? await q.delete().match(op.match)
              : await q.delete().not('user_id', 'is', null); // xoá hết dòng của mình (RLS giới hạn theo uid)
      if (error) {
        // lỗi mạng → dừng, thử lại sau; lỗi dữ liệu (vi phạm ràng buộc...) → bỏ thao tác đó
        if (/fetch|network|timeout/i.test(error.message)) break;
        console.warn(`[db] bỏ thao tác ${op.t} ${op.table}:`, error.message);
      }
      outbox.shift();
      saveOutbox();
    }
  } catch (e) {
    console.warn('[db] gửi thất bại, sẽ thử lại:', (e as Error).message);
  } finally {
    flushing = false;
  }
}

function enqueue(op: Op) {
  if (!supabase) return;
  outbox.push(op);
  if (outbox.length > MAX_OUTBOX) outbox = outbox.slice(-MAX_OUTBOX);
  saveOutbox();
  void flush();
}

if (supabase) {
  AppState.addEventListener('change', (s) => {
    if (s === 'active') void flush();
  });
}

// ---------------------------------------------------------------- thao tác (bật/tắt = thêm/xoá dòng)
const toggle = (table: string, key: string, value: string, on: boolean) =>
  enqueue(on ? { t: 'upsert', table, row: { [key]: value }, ignoreDuplicates: true, onConflict: `user_id,${key}` } : { t: 'delete', table, match: { [key]: value } });

export const db = {
  setLike: (videoId: string, on: boolean) => toggle('likes', 'video_id', videoId, on),
  setSave: (videoId: string, on: boolean) => toggle('saves', 'video_id', videoId, on),
  setFollow: (userId: string, on: boolean) => toggle('follows', 'followee_id', userId, on),
  setCommentLike: (commentId: string, on: boolean) => toggle('comment_likes', 'comment_id', commentId, on),

  addComment: (c: { id: string; videoId: string; text: string; parentId?: string; replyToUserId?: string; createdAt: string }) =>
    enqueue({
      t: 'insert',
      table: 'comments',
      row: { id: c.id, video_id: c.videoId, text: c.text, parent_id: c.parentId ?? null, reply_to_user_id: c.replyToUserId ?? null, created_at: c.createdAt },
    }),

  addSearch: (query: string) =>
    enqueue({ t: 'upsert', table: 'search_history', row: { query, created_at: new Date().toISOString() }, onConflict: 'user_id,query' }),
  removeSearch: (query: string) => enqueue({ t: 'delete', table: 'search_history', match: { query } }),
  clearSearch: () => enqueue({ t: 'delete', table: 'search_history', match: {} }),

  setSettings: (s: { autoScroll: boolean }) =>
    enqueue({ t: 'upsert', table: 'user_settings', row: { auto_scroll: s.autoScroll, updated_at: new Date().toISOString() }, onConflict: 'user_id' }),

  /** nhật ký thao tác khác: xem video, chia sẻ, đổi tốc độ, mở trang tác giả... */
  logEvent: (kind: string, videoId?: string, data: Record<string, unknown> = {}) =>
    enqueue({ t: 'insert', table: 'events', row: { kind, video_id: videoId ?? null, data } }),

  publishVideo: (v: { id: string; storagePath: string; caption: string; hashtags: string[]; sound: string; width?: number; height?: number; createdAt: string }) =>
    enqueue({
      t: 'insert',
      table: 'videos',
      row: {
        id: v.id,
        storage_path: v.storagePath,
        caption: v.caption,
        hashtags: v.hashtags,
        sound: v.sound,
        width: v.width ?? null,
        height: v.height ?? null,
        created_at: v.createdAt,
      },
    }),
};

// ---------------------------------------------------------------- tải video lên kho
/** Tải file video trên máy lên Storage (bucket `videos/<uid>/<id>.mp4`). Trả về đường dẫn trong kho, null nếu lỗi. */
export async function uploadVideoFile(videoId: string, localUri: string): Promise<string | null> {
  if (!supabase || !(await connect()) || !uid) return null;
  try {
    const ext = /\.mov$/i.test(localUri) ? 'mov' : 'mp4';
    const path = `${uid}/${videoId}.${ext}`;
    const body = await (await fetch(localUri)).arrayBuffer();
    const { error } = await supabase.storage
      .from('videos')
      .upload(path, body, { contentType: ext === 'mov' ? 'video/quicktime' : 'video/mp4', upsert: false });
    if (error) throw error;
    return path;
  } catch (e) {
    console.warn('[db] tải video lên thất bại:', (e as Error).message);
    return null;
  }
}

export const publicVideoUrl = (path: string) => supabase?.storage.from('videos').getPublicUrl(path).data.publicUrl ?? path;

// ---------------------------------------------------------------- đọc trạng thái khi mở app
export type RemoteComment = {
  id: string;
  video_id: string;
  user_id: string;
  parent_id: string | null;
  reply_to_user_id: string | null;
  text: string;
  created_at: string;
};
export type RemoteVideo = {
  id: string;
  user_id: string;
  storage_path: string;
  caption: string;
  hashtags: string[];
  sound: string;
  width: number | null;
  height: number | null;
  created_at: string;
};
export type RemoteProfile = { id: string; username: string | null; display_name: string | null; avatar_url: string | null; bio: string | null };

export type RemoteState = {
  uid: string;
  /** chưa có dòng cài đặt → người dùng mới, cần đẩy trạng thái mặc định lên */
  fresh: boolean;
  liked: string[];
  saved: string[];
  following: string[];
  likedComments: string[];
  recent: string[];
  autoScroll?: boolean;
  comments: RemoteComment[];
  videos: RemoteVideo[];
  profiles: RemoteProfile[];
};

/** Đọc toàn bộ dữ liệu của người dùng + nội dung công khai. null nếu chưa cấu hình / offline. */
export async function loadRemoteState(): Promise<RemoteState | null> {
  if (!supabase) return null;
  const id = await connect();
  if (!id) return null;
  try {
    const mine = <T,>(table: string, cols: string) => supabase!.from(table).select(cols).eq('user_id', id) as unknown as Promise<{ data: T[] | null; error: Error | null }>;
    const [likes, saves, follows, cLikes, searches, settings, comments, videos] = await Promise.all([
      mine<{ video_id: string }>('likes', 'video_id'),
      mine<{ video_id: string }>('saves', 'video_id'),
      mine<{ followee_id: string }>('follows', 'followee_id'),
      mine<{ comment_id: string }>('comment_likes', 'comment_id'),
      supabase.from('search_history').select('query').eq('user_id', id).order('created_at', { ascending: false }).limit(10),
      supabase.from('user_settings').select('auto_scroll').eq('user_id', id).maybeSingle(),
      supabase.from('comments').select('*').order('created_at', { ascending: true }).limit(2000),
      supabase.from('videos').select('*').order('created_at', { ascending: false }).limit(200),
    ]);
    const err = [likes, saves, follows, cLikes, searches, settings, comments, videos].find((r) => r.error)?.error;
    if (err) throw err;

    const commentRows = (comments.data ?? []) as RemoteComment[];
    const videoRows = (videos.data ?? []) as RemoteVideo[];
    const otherIds = [...new Set([...commentRows.map((c) => c.user_id), ...videoRows.map((v) => v.user_id)])].filter((x) => x !== id);
    const profiles = otherIds.length ? ((await supabase.from('profiles').select('*').in('id', otherIds)).data ?? []) : [];

    return {
      uid: id,
      fresh: !settings.data,
      liked: (likes.data ?? []).map((r) => r.video_id),
      saved: (saves.data ?? []).map((r) => r.video_id),
      following: (follows.data ?? []).map((r) => r.followee_id),
      likedComments: (cLikes.data ?? []).map((r) => r.comment_id),
      recent: (searches.data ?? []).map((r: { query: string }) => r.query),
      autoScroll: settings.data?.auto_scroll,
      comments: commentRows,
      videos: videoRows,
      profiles: profiles as RemoteProfile[],
    };
  } catch (e) {
    console.warn('[db] đọc dữ liệu thất bại:', (e as Error).message);
    return null;
  }
}
