import { ImageSource } from 'expo-image';
import { createVideoPlayer, VideoThumbnail } from 'expo-video';
import { useEffect, useState } from 'react';
import { Video } from '@/types';

/** Cache ảnh bìa đã tạo (theo nguồn video) — chỉ tạo 1 lần mỗi phiên. */
const cache = new Map<string | number, Promise<VideoThumbnail | null>>();

const THUMB_AT_SECONDS = 0.5;

function generate(source: string | number): Promise<VideoThumbnail | null> {
  const hit = cache.get(source);
  if (hit) return hit;
  const job = (async () => {
    const player = createVideoPlayer(source);
    player.muted = true; // player chỉ để chụp ảnh bìa — không bao giờ phát tiếng
    try {
      const [thumb] = await player.generateThumbnailsAsync(THUMB_AT_SECONDS, { maxWidth: 540 });
      return thumb ?? null;
    } catch {
      return null;
    } finally {
      player.release();
    }
  })();
  cache.set(source, job);
  return job;
}

/**
 * Thông tin khung hình video: ảnh bìa + tỉ lệ (rộng/cao).
 * `landscape` = video quay ngang → hiển thị "contain" (không cắt), có nút Toàn màn hình.
 */
export function useVideoFrame(video: Video) {
  const source = useVideoThumbnail(video);
  const t = source as VideoThumbnail | null;
  // ưu tiên kích thước đọc sẵn từ file (npm run videos); dự phòng: kích thước ảnh bìa
  const aspect =
    video.width && video.height
      ? video.width / video.height
      : t && typeof t.width === 'number' && t.height > 0
        ? t.width / t.height
        : 9 / 16;
  return { source, aspect, landscape: aspect > 1.05 };
}

/** Nguồn ảnh bìa cho video: dùng `thumbnail` nếu có, nếu không thì tạo từ khung hình video. */
export function useVideoThumbnail(video: Video): ImageSource | VideoThumbnail | null {
  const [thumb, setThumb] = useState<VideoThumbnail | null>(null);

  useEffect(() => {
    if (video.thumbnail) return;
    let alive = true;
    generate(video.uri).then((t) => alive && setThumb(t));
    return () => {
      alive = false;
    };
  }, [video.thumbnail, video.uri]);

  if (video.thumbnail) return { uri: video.thumbnail };
  return thumb;
}
