import { create } from 'zustand';

type UIState = {
  /** chế độ tập trung (ví dụ đang mở bình luận) → ẩn tab bar */
  immersive: boolean;
  setImmersive: (v: boolean) => void;
};

export const useUIStore = create<UIState>((set) => ({
  immersive: false,
  setImmersive: (immersive) => set({ immersive }),
}));
