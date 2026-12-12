#!/usr/bin/env node
/**
 * Quét assets/videos/ và sinh src/data/localVideos.ts (Metro cần `require` tĩnh cho từng file).
 * Dùng: thả video vào assets/videos/ rồi chạy `npm run videos`.
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'assets', 'videos');
const out = join(root, 'src', 'data', 'localVideos.ts');
const EXT = /\.(mp4|mov|m4v)$/i;
const MAX_MB = 50;

const files = readdirSync(dir)
  .filter((f) => EXT.test(f))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

for (const f of files) {
  const mb = statSync(join(dir, f)).size / 1024 / 1024;
  if (mb > MAX_MB) console.warn(`⚠️  ${f} nặng ${mb.toFixed(1)} MB — nên nén xuống < ${MAX_MB} MB (720p, H.264) để tải nhanh.`);
}

/**
 * Kích thước HIỂN THỊ của video (đã tính góc xoay) từ hộp `tkhd` của track hình.
 * Dùng để app tự nhận diện video ngang/dọc ngay từ đầu, không cần chờ tạo ảnh bìa.
 */
function videoSize(file) {
  const b = readFileSync(file);
  let i = 0;
  while ((i = b.indexOf('tkhd', i + 1)) > 0) {
    const s = i + 4;
    const m = s + 4 + (b[s] === 1 ? 32 : 20) + 8 + 4 + 4; // vị trí ma trận
    if (m + 44 > b.length) break;
    const w = b.readUInt32BE(m + 36) / 65536;
    const h = b.readUInt32BE(m + 40) / 65536;
    if (!w || !h) continue; // track âm thanh
    const rot = Math.abs(Math.round((Math.atan2(b.readInt32BE(m + 4), b.readInt32BE(m)) * 180) / Math.PI));
    return rot === 90 ? { width: h, height: w } : { width: w, height: h };
  }
  return null;
}

const body = files
  .map((f) => {
    const size = videoSize(join(dir, f));
    const dims = size ? `, width: ${Math.round(size.width)}, height: ${Math.round(size.height)}` : '';
    return `  { file: '${f}', source: require('../../assets/videos/${f}')${dims} },`;
  })
  .join('\n');
writeFileSync(
  out,
  `// FILE TỰ SINH bởi scripts/sync-videos.mjs — đừng sửa tay. Chạy \`npm run videos\` sau khi thêm/xoá video.
export type LocalVideo = { file: string; source: number; width?: number; height?: number };

export const LOCAL_VIDEOS: LocalVideo[] = [
${body}
];
`,
);
console.log(`✓ ${files.length} video → src/data/localVideos.ts`);
files.forEach((f) => {
  const s = videoSize(join(dir, f));
  console.log(`  • ${f}${s ? `  ${s.width}×${s.height}${s.width > s.height ? '  (ngang)' : ''}` : ''}`);
});
