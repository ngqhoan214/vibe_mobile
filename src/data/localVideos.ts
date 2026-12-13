// FILE TỰ SINH bởi scripts/sync-videos.mjs — đừng sửa tay. Chạy `npm run videos` sau khi thêm/xoá video.
export type LocalVideo = { file: string; source: number; width?: number; height?: number };

export const LOCAL_VIDEOS: LocalVideo[] = [
  { file: 'video-01.mp4', source: require('../../assets/videos/video-01.mp4'), width: 576, height: 1024 },
  { file: 'video-02.mp4', source: require('../../assets/videos/video-02.mp4'), width: 576, height: 1024 },
  { file: 'video-03.mp4', source: require('../../assets/videos/video-03.mp4'), width: 576, height: 1024 },
  { file: 'video-04.mp4', source: require('../../assets/videos/video-04.mp4'), width: 576, height: 1024 },
  { file: 'video-05.mp4', source: require('../../assets/videos/video-05.mp4'), width: 1024, height: 576 },
  { file: 'video-06.mp4', source: require('../../assets/videos/video-06.mp4'), width: 576, height: 1024 },
  { file: 'video-07.mp4', source: require('../../assets/videos/video-07.mp4'), width: 576, height: 1024 },
  { file: 'video-08.mp4', source: require('../../assets/videos/video-08.mp4'), width: 576, height: 1024 },
  { file: 'video-09.mp4', source: require('../../assets/videos/video-09.mp4'), width: 922, height: 576 },
  { file: 'video-10.mp4', source: require('../../assets/videos/video-10.mp4'), width: 720, height: 720 },
];
