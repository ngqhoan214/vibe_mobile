import { create } from 'zustand';

/** Vị trí phát cần nối tiếp khi chuyển màn dọc ↔ ngang (docs/design/03 mục C). */
export type ResumePoint = { videoId: string; time: number };

type UIState = {
  /** chế độ tập trung (ví dụ đang mở bình luận) → ẩn tab bar */
  immersive: boolean;
  setImmersive: (v: boolean) => void;
  /** thoát màn xem ngang → video ở feed phát tiếp từ đây */
  resume: ResumePoint | null;
  setResume: (r: ResumePoint | null) => void;
};

export const useUIStore = create<UIState>((set) => ({
  immersive: false,
  setImmersive: (immersive) => set({ immersive }),
  resume: null,
  setResume: (resume) => set({ resume }),
}));
