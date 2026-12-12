import * as ScreenOrientation from 'expo-screen-orientation';

/**
 * Xoay THẬT của iPhone cho chế độ toàn màn hình video ngang (docs/design/03 mục C).
 * Mặc định app khoá dọc (src/app/_layout.tsx).
 */
export function lockLandscape() {
  return ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE_RIGHT).catch(() => {});
}

export function lockPortrait() {
  return ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
}
