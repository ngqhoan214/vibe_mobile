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
