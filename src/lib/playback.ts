import { VideoPlayer } from 'expo-video';

/**
 * Điều phối phát video toàn app: tại một thời điểm CHỈ MỘT player được phát (có tiếng).
 * Player mới "nhận quyền" → player cũ bị dừng + tắt tiếng ngay.
 * Phòng mọi trường hợp tiếng của video khác lọt vào (player dựng sẵn, màn hình khác...).
 */
let owner: VideoPlayer | null = null;

export function claimPlayback(player: VideoPlayer) {
  if (owner && owner !== player) {
    try {
      owner.pause();
      owner.muted = true;
    } catch {
      // player cũ đã bị giải phóng
    }
  }
  owner = player;
}

export function releasePlayback(player: VideoPlayer) {
  if (owner === player) owner = null;
}

export function isPlaybackOwner(player: VideoPlayer) {
  return owner === player;
}

/*
 * Nhớ vị trí đang xem của từng video (theo id) trong phiên.
 * Lướt xa → player bị gỡ; quay lại → player mới tiếp tục từ đây thay vì chiếu lại từ 0.
 */
const positions = new Map<string, number>();

export function rememberPosition(videoId: string, time: number) {
  positions.set(videoId, time);
}

export function positionOf(videoId: string): number {
  return positions.get(videoId) ?? 0;
}
