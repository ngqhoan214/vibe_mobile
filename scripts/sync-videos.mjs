#!/usr/bin/env node
/**
 * Quét assets/videos/ và sinh src/data/localVideos.ts (Metro cần `require` tĩnh cho từng file).
 * Dùng: thả video vào assets/videos/ rồi chạy `npm run videos`.
 */
import { readdirSync, statSync, writeFileSync } from 'node:fs';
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

const body = files.map((f) => `  { file: '${f}', source: require('../../assets/videos/${f}') },`).join('\n');
writeFileSync(
  out,
  `// FILE TỰ SINH bởi scripts/sync-videos.mjs — đừng sửa tay. Chạy \`npm run videos\` sau khi thêm/xoá video.
export type LocalVideo = { file: string; source: number };

export const LOCAL_VIDEOS: LocalVideo[] = [
${body}
];
`,
);
console.log(`✓ ${files.length} video → src/data/localVideos.ts`);
files.forEach((f) => console.log(`  • ${f}`));
