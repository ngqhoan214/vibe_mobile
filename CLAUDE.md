@AGENTS.md

# CLAUDE.md — Yêu cầu dự án VideoTikTok (áp dụng cho MỌI phiên làm việc)

> File này là nguồn yêu cầu gốc. Mọi thay đổi code phải tuân thủ các mục dưới đây.
> Khi yêu cầu thay đổi, cập nhật file này trước rồi mới code.

## 1. Mục tiêu sản phẩm
- Ứng dụng mạng xã hội video ngắn, dạng dọc, cuộn toàn màn hình (tương tự TikTok về **thể loại & cơ chế**, nhưng tên, logo, màu sắc, giao diện là **thiết kế riêng** — không sao chép thương hiệu/asset của TikTok).
- Tên tạm: **Vibe** (có thể đổi trong `app.json` và `src/theme`).
- Ngôn ngữ giao diện: **Tiếng Việt**.

## 2. Nền tảng & phân phối (bắt buộc)
- Ưu tiên **iOS**, cài **trực tiếp lên iPhone, KHÔNG qua App Store**.
- Máy phát triển là **Windows** (không có Mac) ⇒ dùng **Expo (React Native + TypeScript)**.
- Các đường cài đặt được hỗ trợ (chi tiết ở `docs/INSTALL_IOS.md`):
  1. **Expo Go** (chạy thử nhanh, quét QR).
  2. **IPA không ký** build trên GitHub Actions (macOS runner, miễn phí) → ký & cài bằng **Sideloadly / AltStore** với Apple ID miễn phí (hết hạn 7 ngày, ký lại).
  3. **EAS Build ad-hoc / internal** nếu có Apple Developer Program.
- Không thêm thư viện native nào mà Expo Go không hỗ trợ, trừ khi đã cập nhật hướng dẫn build.

## 3. UI/UX (bắt buộc, đồng nhất giữa mọi trang)
- Phong cách hiện đại 2025–2026: dark-first, nền tối sâu, **glassmorphism / "liquid glass"** (blur + viền mờ) cho thanh tab, sheet, nút nổi; bo góc lớn; chuyển động mượt; haptics khi tương tác.
- **Mọi màu, cỡ chữ, khoảng cách, bo góc, bóng, thời lượng animation phải lấy từ `src/theme`** — tuyệt đối không hard-code giá trị trong màn hình.
- **Mọi thành phần lặp lại dùng component chung trong `src/components/ui`** (Button, Avatar, Text, IconButton, GlassView, Screen, Header, Chip, EmptyState...). Không tạo bản sao style ở từng màn hình.
- Tôn trọng Safe Area (notch, Dynamic Island, home indicator).
- Vùng chạm tối thiểu 44×44pt; tương phản chữ đạt WCAG AA; có `accessibilityLabel` cho nút icon.
- Icon: `@expo/vector-icons` (Ionicons) — một bộ icon duy nhất.
- Phản hồi khi nhấn icon hành động (tim, bình luận, lưu, chia sẻ...): **chỉ sáng lên** (quầng sáng `colors.pressGlow`/`colors.glow`), **không phóng to/nảy** — khung icon kích thước cố định để không vỡ bố cục.
- Mở/đóng panel, sheet: dùng `withTiming` + ease-out (`SHEET_TIMING`), **không dùng spring** — vào thẳng vị trí, không nảy lên xuống. Panel đóng được bằng kéo xuống ở bất kỳ đâu và chạm vùng bên ngoài.
- Cột hành động trên video nằm **sát mép phải** (lề phải `spacing.xs`), không đẩy vào giữa màn hình.
- Trạng thái đầy đủ cho mỗi màn hình: loading (skeleton), rỗng (EmptyState), lỗi.

## 4. Kiến trúc & quy ước code
- Expo SDK mới nhất, **expo-router** (định tuyến theo file trong `app/`), TypeScript strict.
- Import theo alias `@/` (= `src/`).
- Cấu trúc:
  - `src/app/` – route/màn hình (mỏng, chỉ ghép component). Tab bar: `src/components/navigation/GlassTabBar.tsx`.
  - `src/theme/` – design tokens.
  - `src/components/ui/` – component nền tảng; `src/components/<feature>/` – component theo tính năng.
  - `src/data/` – nguồn dữ liệu (hiện là mock; sau thay bằng API qua cùng interface trong `src/services`).
  - `assets/videos/` – video mẫu đóng gói trong app; thêm/xoá xong chạy `npm run videos` (xem `docs/VIDEOS.md`). Không dùng URL video mẫu bên ngoài.
  - `src/store/` – state toàn cục (zustand).
  - `src/services/db.ts` – **lớp dữ liệu duy nhất** (Supabase). Mọi thao tác người dùng phải được lưu qua đây (action trong store gọi `db.*`); màn hình không gọi Supabase trực tiếp. Khoá trong `.env.local` (chỉ Publishable key). Xem `docs/DATABASE.md`.
  - `src/types/` – kiểu dữ liệu dùng chung.
- Video: `expo-video`. Danh sách feed: `FlatList` phân trang theo chiều cao màn hình, chỉ phát video đang hiển thị.
- **Chỉ một video có tiếng tại một thời điểm**: mọi player phải qua `src/lib/playback.ts` (`claimPlayback` khi phát, câm + dừng khi không được phép). Player dựng sẵn/chụp ảnh bìa luôn `muted`. Video kế chỉ phát khi video hiện tại đã xem hết (tự cuộn) hoặc người dùng lướt.
- Tên file component: PascalCase; hook: `useXxx`.
- Trước khi báo hoàn thành: chạy `npx tsc --noEmit` và `npx expo-doctor` (nếu có mạng) phải sạch.

- Tính năng có thay đổi UX đáng kể: viết tài liệu thiết kế trong `docs/design/NN-ten.md` (vấn đề → nghiên cứu mẫu → hành vi → kiến trúc → tiêu chí chấp nhận) trước khi code.
- Một mẫu cho mỗi việc: bình luận = `CommentsPanel` (video thu nhỏ, luồng 2 tầng, phản hồi hiện 5/lần), tìm kiếm = màn `/search` + `src/lib/search.ts`.
- Cử chỉ trên video (không được xung đột): chạm 1 lần = dừng/phát (khi dừng hiện "đã xem / tổng") · chạm đúp = tim · giữ nửa phải = 2x · lướt dọc = đổi video · lướt trái = trang tác giả trượt vào theo tay · kéo thanh tiến trình = tua.
- Video ngang: hiển thị `contain` (không cắt), nút "Toàn màn hình" → **xoay thật của iPhone** (`expo-screen-orientation`, `src/lib/orientation.ts`; app khoá dọc ở mọi chỗ khác). Khung video giữ nguyên (cùng player), chỉ đổi kích thước. Bố cục ngang: ← · chú thích · ⋯ / thẻ tác giả + theo dõi / phát-dừng giữa / "00:20 / 00:29" + thanh tua / tim · bình luận · lưu … tốc độ. Mặc định chỉ có video, chạm để hiện.
- Thanh trạng thái: dùng `<StatusBar>` của `expo-status-bar`; KHÔNG dùng option `statusBarHidden`/`statusBarStyle` của Stack (cần UIViewControllerBasedStatusBarAppearance=YES → lỗi đỏ trong Expo Go).
- Lướt sang video khác rồi quay lại → video phát lại TỪ ĐẦU (tạm dừng / bình luận / trang tác giả / toàn màn hình thì giữ nguyên vị trí).
- Player dựng sẵn: KHÔNG gán `playbackRate` khi chưa được phép phát (trên iOS gán rate = phát).

## 5. Quy trình làm việc
- Làm theo **WBS** trong `docs/WBS.md`; cập nhật trạng thái (☐ / ◐ / ☑) sau mỗi hạng mục.
- Làm phần thiết yếu (MVP) trước, mở rộng sau.
- Mỗi tính năng mới: thêm vào WBS → code → kiểm tra type → cập nhật tài liệu.
- Cài thư viện bằng `npx expo install <pkg>` (đã có `.npmrc` legacy-peer-deps).
- Không sửa file bằng `Get-Content`/`Set-Content` của Windows PowerShell 5.1 (làm hỏng UTF-8 tiếng Việt) — dùng công cụ Edit/Write hoặc Node.

## 6. Git & GitHub (bắt buộc)
- Commit và push **bằng tài khoản Git/GitHub của chủ dự án** (git config `user.name`/`user.email` sẵn có trên máy).
- **KHÔNG** thêm dòng `Co-Authored-By: Claude`, "Generated with Claude Code" hay bất kỳ ghi công AI nào vào commit, PR, tag.
- Không commit `node_modules/`, `ios/`, `android/`, `dist/`, file bí mật.
