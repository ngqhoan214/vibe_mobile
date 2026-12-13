import { User, Video } from '@/types';

/** Chuẩn hoá để so khớp: chữ thường, bỏ dấu tiếng Việt, bỏ # @. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[#@]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const tokens = (s: string) => normalize(s).split(' ').filter((t) => t.length > 0);

/** Điểm liên quan của video với truy vấn (0 = không khớp). */
function scoreVideo(v: Video, author: User | undefined, q: string): number {
  const qTokens = tokens(q);
  if (!qTokens.length) return 0;
  const tags = v.hashtags.map(normalize);
  const caption = normalize(v.caption);
  const sound = normalize(v.sound);
  const name = author ? normalize(`${author.username} ${author.displayName}`) : '';
  let score = 0;
  for (const t of qTokens) {
    let hit = 0;
    if (tags.some((h) => h === t)) hit += 5;
    else if (tags.some((h) => h.includes(t))) hit += 3;
    if (name.includes(t)) hit += 4;
    if (caption.includes(t)) hit += 3;
    if (sound.includes(t)) hit += 2;
    if (!hit) return 0; // mọi từ khoá đều phải khớp ở đâu đó
    score += hit;
  }
  return score;
}

export function searchVideos(query: string, videos: Video[], users: Record<string, User>): Video[] {
  return videos
    .map((v) => ({ v, s: scoreVideo(v, users[v.userId], query) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || b.v.likes - a.v.likes)
    .map((x) => x.v);
}

export function searchUsers(query: string, users: Record<string, User>, excludeId?: string): User[] {
  const q = normalize(query);
  if (!q) return [];
  return Object.values(users)
    .filter((u) => u.id !== excludeId && normalize(`${u.username} ${u.displayName}`).includes(q))
    .sort((a, b) => b.followers - a.followers);
}

/** Video tương tự video gốc: chung hashtag, cùng tác giả, cùng âm thanh. */
export function relatedVideos(seed: Video, videos: Video[], limit = 12): Video[] {
  return videos
    .filter((v) => v.id !== seed.id)
    .map((v) => {
      const shared = v.hashtags.filter((h) => seed.hashtags.includes(h)).length;
      const s = shared * 3 + (v.userId === seed.userId ? 2 : 0) + (v.sound === seed.sound ? 2 : 0);
      return { v, s };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || b.v.likes - a.v.likes)
    .slice(0, limit)
    .map((x) => x.v);
}

/** Gợi ý mờ cho ô tìm kiếm từ video đang xem. */
export function suggestionFor(seed: Video | undefined, author: User | undefined): string | undefined {
  if (!seed) return undefined;
  if (seed.hashtags[0]) return `#${seed.hashtags[0]}`;
  if (author) return `@${author.username}`;
  return seed.caption.split(' ').slice(0, 3).join(' ') || undefined;
}

// ---------------------------------------------------------------------------
// Gợi ý theo chữ gõ — docs/design/04-search-tabs-suggestions.md
// ---------------------------------------------------------------------------

/** Chuẩn hoá 1 ký tự (giữ nguyên độ dài 0/1) để ánh xạ vị trí khớp về chuỗi gốc. */
function foldChar(ch: string): string {
  return ch.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[#@]/g, '').charAt(0);
}

/**
 * Vị trí [start, end) trong `label` khớp với truy vấn (so khớp không dấu, bỏ # @).
 * Dùng để tô đậm phần khớp trong danh sách gợi ý.
 */
export function matchRange(label: string, query: string): [number, number] | null {
  const q = normalize(query);
  if (!q) return null;
  let folded = '';
  const pos: number[] = [];
  for (let i = 0; i < label.length; i++) {
    const f = foldChar(label[i]);
    if (!f) continue;
    folded += f;
    pos.push(i);
  }
  const at = folded.indexOf(q);
  if (at < 0) return null;
  return [pos[at], pos[at + q.length - 1] + 1];
}

export type SuggestionKind = 'recent' | 'user' | 'tag' | 'phrase' | 'sound';

export type Suggestion = {
  key: string;
  kind: SuggestionKind;
  /** chữ hiển thị */
  label: string;
  /** truy vấn chạy khi chọn */
  query: string;
  user?: User;
};

/** 0 = khớp đầu chuỗi, 1 = khớp đầu một từ, 2 = khớp giữa từ, -1 = không khớp */
function rank(text: string, q: string): number {
  const n = normalize(text);
  const at = n.indexOf(q);
  if (at < 0) return -1;
  if (at === 0) return 0;
  return n[at - 1] === ' ' || n[at - 1] === '.' ? 1 : 2;
}

/** Cụm từ (≤ 5 từ) trong chú thích bắt đầu từ từ đầu tiên khớp truy vấn. */
function phraseFrom(caption: string, q: string): string | null {
  const words = caption.split(/\s+/).filter(Boolean);
  const first = normalize(q).split(' ')[0];
  const i = words.findIndex((w) => normalize(w).startsWith(first));
  if (i < 0) return null;
  const phrase = words
    .slice(i, i + 5)
    .join(' ')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .trim();
  return phrase && normalize(phrase).includes(normalize(q)) ? phrase : null;
}

/** Danh sách gợi ý cho chữ đang gõ: lịch sử → người dùng → hashtag → cụm từ → âm thanh. */
export function suggestQueries(
  text: string,
  videos: Video[],
  users: Record<string, User>,
  recent: string[],
  opts: { excludeUserId?: string; limit?: number } = {},
): Suggestion[] {
  const q = normalize(text);
  if (!q) return [];
  const limit = opts.limit ?? 10;
  const seen = new Set<string>();
  const out: Suggestion[] = [];
  const push = (s: Suggestion) => {
    const k = normalize(s.query) + s.kind.charAt(0);
    if (seen.has(k) || seen.has(normalize(s.query))) return;
    seen.add(k);
    seen.add(normalize(s.query));
    out.push(s);
  };
  const byRank = <T,>(items: T[], textOf: (t: T) => string, tie: (a: T, b: T) => number = () => 0) =>
    items
      .map((it) => ({ it, r: rank(textOf(it), q) }))
      .filter((x) => x.r >= 0)
      .sort((a, b) => a.r - b.r || tie(a.it, b.it))
      .map((x) => x.it);

  byRank(recent, (r) => r)
    .slice(0, 3)
    .forEach((r) => push({ key: `r:${r}`, kind: 'recent', label: r, query: r }));

  byRank(
    Object.values(users).filter((u) => u.id !== opts.excludeUserId),
    (u) => `${u.username} ${u.displayName}`,
    (a, b) => b.followers - a.followers,
  )
    .slice(0, 3)
    .forEach((u) => push({ key: `u:${u.id}`, kind: 'user', label: u.displayName, query: `@${u.username}`, user: u }));

  const tagLikes = new Map<string, number>();
  videos.forEach((v) => v.hashtags.forEach((h) => tagLikes.set(h, (tagLikes.get(h) ?? 0) + v.likes)));
  byRank([...tagLikes.keys()], (h) => h, (a, b) => (tagLikes.get(b) ?? 0) - (tagLikes.get(a) ?? 0))
    .slice(0, 4)
    .forEach((h) => push({ key: `t:${h}`, kind: 'tag', label: `#${h}`, query: `#${h}` }));

  const phrases = videos
    .slice()
    .sort((a, b) => b.likes - a.likes)
    .map((v) => phraseFrom(v.caption, text))
    .filter((p): p is string => !!p);
  phrases.slice(0, 4).forEach((p) => push({ key: `p:${p}`, kind: 'phrase', label: p, query: p }));

  byRank([...new Set(videos.map((v) => v.sound))], (s) => s)
    .slice(0, 2)
    .forEach((s) => push({ key: `s:${s}`, kind: 'sound', label: s, query: s }));

  return out.slice(0, limit);
}
