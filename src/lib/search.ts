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
