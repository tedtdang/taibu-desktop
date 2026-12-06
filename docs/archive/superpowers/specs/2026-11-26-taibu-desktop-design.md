# Thiết kế Ứng dụng Desktop: Thái Bốc / Tử Vi & Bát Tự Desktop (`taibu-desktop`)

## 1. Mục tiêu & Lý do (Intent & Why)
Xây dựng một ứng dụng desktop chạy native trên Windows, lấy cảm hứng và kiến trúc tính toán từ [hhszzzz/taibu](https://github.com/hhszzzz/taibu), nhưng **tinh gọn và tối ưu cho người dùng cá nhân**:
- Chỉ tập trung vào **2 môn cốt lõi**: **Bát Tự (Tứ Trụ)** và **Tử Vi Đẩu Số**.
- Chạy **độc lập trên máy tính (local-first)**, không cần Docker, PostgreSQL hay Redis như bản web gốc của `taibu`.
- Giao diện **tiếng Việt**, trực quan, dễ đọc lá số.
- Tích hợp **AI Chat luận giải** trực tiếp bên cạnh lá số, cho phép người dùng tự nhập **API key** (OpenAI, Google Gemini, Anthropic Claude hoặc bất kỳ endpoint tương thích OpenAI nào).
- **Trọn gói cài đặt môi trường**: tự động kiểm tra và cài đặt các công cụ cần thiết cho Tauri v2 trên Windows (Rust `rustup` và Visual Studio C++ Build Tools) trước khi build.

## 2. Phạm vi (Goals, Non-Goals, Anti-Goals)

### Goals
1. **Lập lá số chính xác bằng thuật toán (Deterministic Engine):**
   - **Quy ước thời gian & lịch:**
     - Sử dụng **giờ địa phương (local clock time)** do người dùng nhập trực tiếp, không quy đổi Giờ Mặt Trời thực theo kinh độ.
     - **Bát Tự:** Tính theo **lịch Tiết Khí** (Lập Xuân làm đầu năm, các tiết khí làm ranh giới tháng — chuẩn `lunar-javascript` `EightChar`).
     - **Tử Vi Đẩu Số:** Tính theo **lịch Âm** (Tết Âm Lịch làm ranh giới năm `yearDivide: 'normal'`, `horoscopeDivide: 'normal'`). Mặc định xử lý Dạ Tý (`23:00–23:59`) sang ngày mới và tháng nhuận chia nửa tháng (`fixLeap: true`), có thể tùy chỉnh trong Cài đặt nếu cần.
   - **Tử Vi Đẩu Số:** Dùng thư viện `iztro` (MIT) để an sao 12 cung, chính tinh, phụ tinh, Tứ Hóa (Lộc/Quyền/Khoa/Kỵ), Đại Hạn, Lưu Niên theo giới tính, ngày sinh dương/âm lịch và giờ sinh.
   - **Bát Tự (Tứ Trụ):** Dùng thư viện `lunar-javascript` (MIT) để tính Tứ Trụ (Năm, Tháng, Ngày, Giờ), Can Chi, Tàng Can, Thập Thần, Ngũ Hành vượng suy, Đại Vận, Lưu Niên và quy đổi lịch Âm/Dương.
   - Tham khảo cấu trúc dữ liệu có cấu trúc (structured chart summary) từ `taibu/packages/core` để truyền ngữ cảnh chính xác cho AI, tránh việc AI tự tính sai lá số.
2. **Giao diện Desktop Tiếng Việt:**
   - Màn hình chính chia bố cục rõ ràng:
     - **Thanh bên trái:** Quản lý hồ sơ lá số (Tạo mới, sửa, xóa, tìm kiếm, lưu cục bộ).
     - **Khu vực trung tâm:** Chuyển đổi giữa **Lá số Tử Vi (lưới 12 cung truyền thống + Thiên Bàn ở giữa)** và **Lá số Bát Tự (4 cột Trụ + Tàng Can + Thập Thần + Biểu đồ Ngũ Hành + Đại Vận)**. Cho phép chọn năm/tháng xem **Đại Vận / Lưu Niên**.
     - **Bảng bên phải:** **AI Chat Luận Giải** gắn trực tiếp với lá số đang mở, có sẵn các nút gợi ý nhanh (Tổng quan mệnh cục, Sự nghiệp & Tài lộc, Tình duyên & Gia đạo, Vận hạn năm nay, So sánh kết hợp Bát Tự + Tử Vi) và hỗ trợ streaming phản hồi.
   - **Cài đặt (Settings modal):** Chọn nhà cung cấp AI (OpenAI, Gemini, Claude, Custom OpenAI-compatible Base URL), nhập Model name, API Key, System Prompt tùy chỉnh.
3. **Lưu trữ cục bộ (Local Storage):**
   - Lưu danh sách hồ sơ, lịch sử chat theo từng hồ sơ, và cấu hình API key ngay trong thư mục dữ liệu người dùng Windows (`%APPDATA%/taibu-desktop/`).
4. **Tự động cài đặt Toolchain (Windows):**
   - Cung cấp script tự động (`scripts/setup-windows.ps1`) kiểm tra và cài đặt qua `winget` nếu máy chưa có:
     - `Rustlang.Rustup` (cài `rustc` + `cargo`)
     - `Microsoft.VisualStudio.2022.BuildTools` (kèm workload `Microsoft.VisualStudio.Workload.VCTools` + Windows SDK)
   - Kiểm tra WebView2 (đã xác nhận có sẵn `158.0.4370.33` trên máy hiện tại).

### Non-Goals
- Không triển khai các môn khác của `taibu` (Kỳ Môn, Lục Hào, Mai Hoa, Đại Lục Nhâm, Thái Ất, Tarot, Chiêm tinh Tây phương) trong phiên bản này.
- Không dựng backend server riêng, không cần đăng nhập/tài khoản, không dùng PostgreSQL/Redis.
- Không đóng gói bản macOS/Linux (chỉ tập trung kiểm thử và chạy trên Windows).

### Anti-Goals
- **Không để LLM tự tính Can Chi hay an sao Tử Vi**: Mọi dữ liệu lá số phải do engine `iztro` + `lunar-javascript` tính toán chính xác rồi mới gửi cho AI luận giải.
- **Không làm giao diện quá tải chữ Hán thô**: Phải Việt hóa tên cung, tên sao, Can Chi, Thập Thần, Ngũ Hành rõ ràng (có thể kèm chú thích Hán-Việt khi cần).

## 3. Ràng buộc kỹ thuật (Constraints)
- **Hệ điều hành:** Windows (x86_64).
- **Công cụ hiện có trên máy:** `node`, `npm`, `pnpm`, `winget`, `WebView2` (158.0.4370.33) đã sẵn sàng; `cargo`/`rustc` và `MSVC Build Tools` chưa có và sẽ được cài đặt tự động.
- **Thư mục dự án:** `C:\Users\dtngh\.gemini\antigravity\scratch\taibu-desktop` (do chưa có workspace đang mở).
- **Bản quyền:** `hhszzzz/taibu` dùng AGPL-3.0; app mới sẽ dùng trực tiếp `iztro` (MIT) và `lunar-javascript` (MIT) làm engine tính toán và tự cài đặt phần UI/AI/Việt hóa để giữ mã nguồn sạch sẽ, gọn nhẹ.

## 4. Các phương án đã cân nhắc (Approaches)
1. **Electron + React + Vite + TypeScript:**
   - *Ưu điểm:* Dùng ngay `node` & `pnpm` sẵn có, không cần cài Rust hay MSVC Build Tools.
   - *Nhược điểm:* Bộ cài nặng (~90–120 MB), tốn RAM hơn.
2. **Tauri v2 + React + Vite + TypeScript *(Được chọn)*:**
   - *Ưu điểm:* File cài `.exe` siêu nhẹ (~10 MB), ít tốn RAM, tận dụng WebView2 có sẵn trên Windows.
   - *Nhược điểm:* Cần cài thêm Rust và Visual Studio C++ Build Tools trên Windows. Người dùng đã chọn phương án này và yêu cầu tự động hóa việc cài đặt toolchain trọn gói.

## 5. Kiến trúc hệ thống (Architecture)

```
┌─────────────────────────────────────────────────────────────┐
│                    Tauri v2 Desktop App                     │
│  ┌───────────────────────────────────────────────────────┐  │
│  │           Frontend (React 19 + Vite + TS)             │  │
│  │  - Tailwind CSS + Lucide Icons                        │  │
│  │  - Engine Layer:                                      │  │
│  │      • src/engine/ziwei.ts  (iztro + Việt hóa)        │  │
│  │      • src/engine/bazi.ts   (lunar-javascript + V.hóa)│  │
│  │      • src/engine/prompt.ts (xuất JSON/Markdown cho AI)│  │
│  │  - UI Components:                                     │  │
│  │      • Sidebar hồ sơ                                  │  │
│  │      • Bảng Lá Số Tử Vi (12 cung) & Bát Tự (4 trụ)    │  │
│  │      • AI Chat Panel (streaming + gợi ý nhanh)        │  │
│  │      • Settings Modal (API Key & Provider)            │  │
│  └──────────────────────────┬────────────────────────────┘  │
│                             │ Tauri IPC (invoke)            │
│  ┌──────────────────────────▼────────────────────────────┐  │
│  │              Rust Backend (src-tauri)                 │  │
│  │  - File Storage Commands (lưu/đọc profiles, chats,    │  │
│  │    settings vào %APPDATA%/taibu-desktop/*.json)       │  │
│  │  - AI Proxy / HTTP Client (gọi API OpenAI / Gemini /  │  │
│  │    Claude tránh lỗi CORS từ WebView, hỗ trợ stream)   │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### Chi tiết các phần chính
1. **Lớp Engine (`src/engine/`):**
   - `ziwei.ts`: Nhận `(date, timeIndex, gender, isLunar)` -> gọi `iztro.astro.bySolar(...)` / `byLunar(...)` -> map sang cấu trúc tiếng Việt (12 cung, chính tinh, phụ tinh, độ sáng miếu/vượng/đắc/hãm, Tứ Hóa, Đại Hạn, Lưu Niên).
   - `bazi.ts`: Nhận `(date, hour, minute, gender, isLunar)` -> gọi `lunar-javascript` (`Solar`/`Lunar` -> `EightChar`) -> tính 4 trụ Can Chi, Nạp Âm, Tàng Can, Thập Thần, Vòng Trường Sinh, thống kê điểm Ngũ Hành, Đại Vận 10 năm và Lưu Niên.
   - `contextBuilder.ts`: Chuyển đổi cả 2 lá số của hồ sơ thành bản tóm tắt chuẩn xác (Markdown/JSON gọn) để nhúng vào system prompt khi chat với AI.
2. **Lớp Rust Backend (`src-tauri/src/`):**
   - Quản lý đọc/ghi file JSON an toàn trong `app_data_dir` (`profiles.json`, `settings.json`, `chats/<profile_id>.json`).
   - Command gọi LLM API (`send_ai_chat`) dùng `reqwest` với streaming (`tauri::ipc::Channel` hoặc Tauri event `ai-chunk`) để không bị vướng CORS khi gọi Anthropic/OpenAI/Gemini trực tiếp từ WebView.
3. **Cài đặt trọn gói (`scripts/setup-windows.ps1`):**
   - Kiểm tra `winget`, `rustup`/`cargo`, `cl.exe` (MSVC Build Tools), `node`, `pnpm`.
   - Tự động chạy cài đặt những phần còn thiếu (`Rustlang.Rustup`, `Microsoft.VisualStudio.2022.BuildTools` với `--override "--wait --quiet --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"`).
   - Cập nhật `PATH` và kiểm tra `pnpm tauri build` / `pnpm tauri dev` chạy thông suốt.

## 6. Những phần để builder tự quyết định (What's left to the builder)
- Thiết kế chi tiết bảng màu, typography (giao diện sáng/tối nhẹ nhàng phong cách Á Đông hiện đại), bố cục responsive trong cửa sổ desktop.
- Bảng từ điển ánh xạ thuật ngữ Hán -> Việt đầy đủ cho `iztro` và `lunar-javascript`.
- Chi tiết cấu trúc JSON lưu trữ cục bộ và xử lý lỗi mạng/API key không hợp lệ.
- Danh sách model mặc định gợi ý cho từng nhà cung cấp AI (OpenAI, Gemini, Claude).
