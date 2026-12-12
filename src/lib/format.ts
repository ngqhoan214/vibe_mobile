/** 1234 -> "1,2K", 1_500_000 -> "1,5M" (định dạng Việt Nam). */
export function formatCount(n: number): string {
  const fmt = (v: number, s: string) => `${v.toFixed(1).replace(/\.0$/, '').replace('.', ',')}${s}`;
  if (n >= 1_000_000_000) return fmt(n / 1_000_000_000, 'B');
  if (n >= 1_000_000) return fmt(n / 1_000_000, 'M');
  if (n >= 1_000) return fmt(n / 1_000, 'K');
  return String(n);
}

/** Thời gian tương đối: "vừa xong", "5 phút", "3 giờ", "2 ngày". */
export function timeAgo(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'vừa xong';
  if (diff < 3600) return `${Math.floor(diff / 60)} phút`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} ngày`;
  return `${Math.floor(diff / 604800)} tuần`;
}
