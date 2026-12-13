import { create } from 'zustand';
import { haptic } from '@/lib/haptics';
import { db, dbEnabled, uploadVideoFile } from '@/services/db';
import { Video } from '@/types';

/** Trạng thái tải video lên máy chủ — docs/design/06-upload-video.md */
export type UploadStatus = 'uploading' | 'error';

export type UploadJob = {
  status: UploadStatus;
  /** 0 → 1; -1 = không đo được (máy không hỗ trợ %) */
  progress: number;
  error?: string;
  video: Video;
  uri: string;
  mime?: string;
};

type UploadState = {
  /** chỉ chứa lượt đang tải / lỗi; xong thì xoá khỏi đây */
  jobs: Record<string, UploadJob>;
  start: (video: Video, uri: string, mime?: string) => void;
  retry: (videoId: string) => void;
};

/** cập nhật % tối đa ~10 lần/giây để không render lại liên tục */
const PROGRESS_STEP = 0.02;

export const useUploadStore = create<UploadState>((set, get) => {
  const patch = (id: string, p: Partial<UploadJob>) =>
    set((s) => (s.jobs[id] ? { jobs: { ...s.jobs, [id]: { ...s.jobs[id], ...p } } } : s));

  const run = async (id: string) => {
    const job = get().jobs[id];
    if (!job) return;
    patch(id, { status: 'uploading', progress: -1, error: undefined });
    try {
      const path = await uploadVideoFile(id, job.uri, {
        mime: job.mime,
        onProgress: (p) => {
          const cur = get().jobs[id]?.progress ?? 0;
          if (p >= 1 || p - cur >= PROGRESS_STEP) patch(id, { progress: p });
        },
      });
      const v = job.video;
      db.publishVideo({
        id: v.id,
        storagePath: path,
        caption: v.caption,
        hashtags: v.hashtags,
        sound: v.sound,
        width: v.width,
        height: v.height,
        createdAt: v.createdAt,
      });
      set((s) => {
        const { [id]: _done, ...rest } = s.jobs;
        return { jobs: rest };
      });
      haptic.success();
    } catch (e) {
      const err = e as Error & { statusCode?: string; error?: string };
      console.warn('[upload] lỗi', id, { mime: job.mime, uri: job.uri.slice(-40), message: err.message, statusCode: err.statusCode, error: err.error });
      patch(id, { status: 'error', error: err.message });
    }
  };

  return {
    jobs: {},
    start: (video, uri, mime) => {
      if (!dbEnabled) return; // chưa cấu hình máy chủ → chỉ lưu trên máy
      set((s) => ({ jobs: { ...s.jobs, [video.id]: { status: 'uploading', progress: -1, video, uri, mime } } }));
      void run(video.id);
    },
    retry: (id) => {
      if (get().jobs[id]?.status === 'error') void run(id);
    },
  };
});
