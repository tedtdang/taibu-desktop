# Danh Sách Task (Taibu v2)

## P0 — Vệ sinh & Bảo mật
- [x] `[A]` Khóa chặt `cloudflare-worker/worker.js` (CORS allowlist `tedtdang.github.io` + `localhost`, chỉ cho phép `/models` và `/chat/completions`, chặn model trả phí khi dùng key chung, giới hạn `max_tokens`).
- [x] `[A]` Cho phép `src-tauri/src/ai.rs` chạy với proxy mặc định khi `apiKey` rỗng.
- [x] `[A]` Cập nhật `.github/workflows/deploy.yml` chạy `npm test`, `npm run typecheck`, `npm run build` trước khi deploy.
- [x] `[B]` Dời `docs/superpowers/` vào `docs/archive/` để thống nhất một nguồn sự thật tại `_docs/`.

## P1 — Engine Chính Xác
- [x] `[A]` Sửa `BaziDayunItem.stemTenGod` tính đúng Thập Thần thật thay vì tên Can.
- [x] `[A]` Thêm `weightedElementCounts` (tính cả Tàng Can & Nguyệt Lệnh) và `currentYearGanZhi` vào `BaziChart`.

## P2 — Facts Layer
- [x] `[A]` Tạo `src/engine/chartFacts.ts` với `ChartFacts` (Fact ID ổn định, Vượng/Nhược có điểm, Tương tác Địa Chi, TPTC **cả 12 cung** Tử Vi).
- [x] `[A]` Cập nhật `src/engine/contextBuilder.ts` xuất dữ liệu từ `ChartFacts`.

## P3 — Knowledge Pipeline
- [x] `[K]` Làm sạch `public/knowledge.md`: tách ca nghiệm lý, gắn nhãn trường phái `[Nam Phái]` / `[Bắc Phái]` / `[Tử Bình Chân Thuyên]`.

## P4 — AI Orchestration & Output Linter
- [x] `[A]` Tạo `src/engine/outputLinter.ts` kiểm tra chữ Hán, LaTeX thô và tích hợp vào `ChatPanel.tsx`.
- [x] `[K]` Xây dựng bộ eval tự động 60 ca với golden outputs (`src/eval/`: 60 golden lá số + bất biến, đối chiếu độc lập `sxtwl` 60/60, `evaluateAiOutput` + 2 golden output AI, runner live `npm run eval:ai`).
- [ ] `[K]` Chạy `npm run eval:ai` trên máy local (proxy bị chặn trong môi trường cloud), lưu báo cáo baseline và đưa output đạt chuẩn vào `src/eval/fixtures/`.
- [x] `[A]` Tự chuyển chữ Hán lọt vào đầu ra AI sang Hán-Việt (`hanVietSanitizer.ts` trong `lintAiOutput`), thêm `[F.BZ.TEN_GODS]`, `[F.ZW.MENH_THAN]` và khối "QUY TẮC ĐẦU RA BẮT BUỘC" ở cuối prompt.
- [x] `[K]` Chạy lại `eval:ai` 5 ca với prompt mới: 0/5 → 1/5, TPTC/Thập Thần/Fact ID về 0.
- [ ] `[K]` Chạy `eval:ai` đủ 60 ca làm baseline chính thức.
- [x] `[A]` Tính bằng code: Phi Hóa theo Can 12 cung `[F.ZW.PHI_HOA]` (cả Tự Hóa) và Ngũ hành Bản mệnh ↔ Cục ↔ 12 cung `[F.ZW.NGU_HANH]`.
- [x] `[K]` Mẫu luận từng cung theo 4 bước (Chính tinh đắc hãm + Ngũ hành → Phụ tinh → Tứ Hóa/Phi Hóa → Tam Phương Tứ Chính), chỉ dùng Facts; thêm gợi ý nhanh "Luận cung…".
- [x] `[K]` Tri thức có cấu trúc (JSON chính tinh/phụ tinh/cách cục/12 cung) lọc theo sao có trên lá số — làm sau baseline 60 ca để đo trước/sau. Kiểm tra giấy phép nguồn trước khi gộp.
- [x] `[A]` Proxy hỗ trợ Gemini mặc định + tự dự phòng OpenRouter (ADR-007, đã lên `main`).
- [x] `[A]` Triển khai worker mới lên Cloudflare + thêm secret `GEMINI_API_KEY`, rồi gộp nhánh `gemini-default` (đổi model mặc định của app).
- [x] `[A]` Giới hạn lượt theo IP trong worker trước khi bật thanh toán cho khóa Gemini.
- [x] `[B]` Hiển thị cảnh báo `evaluateAiOutput` (sai trụ, sai TPTC, Vượng/Nhược ngược Facts) ngay dưới câu trả lời trong `ChatPanel`.

## P5 — UX & Phát hành
- [x] `[B]` Thêm hiển thị phiên bản engine & tri thức vào footer bản in PDF.
- [x] `[B]` Xuất/nhập hồ sơ người dùng (`src/lib/profileBackup.ts`, JSON backup v1, PR #8).
- [x] `[B]` Dùng chung hằng số `MIN_BIRTH_YEAR`/`MAX_BIRTH_YEAR` giữa `ProfileModal.tsx` và `profileBackup.ts` (PR #11).
- [x] `[B]` Kiểm tra giới hạn độ dài và định dạng ngày của `gmt`, `createdAt`, `exportedAt` khi nhập backup (PR #11).
- [ ] `[A]` Ký số bản Windows `.exe` qua GitHub Actions (đã có `.github/workflows/release.yml` build NSIS chưa ký + `scripts/bump-version.mjs`; phần ký số vẫn chờ chứng chỉ `WINDOWS_CERTIFICATE`).

## P6 — Phát hiện từ bộ eval (2026-12-12)
- [x] `[A]` Thập Thần Đại Vận sai với Nhật chủ Âm (Ất/Đinh/Kỷ/Tân/Quý) — 105/382 mục, đã gửi sai vào ngữ cảnh AI. Sửa bằng `LunarUtil.SHI_SHEN`, thêm bất biến đối chiếu Ngũ Hành/Âm Dương độc lập.
- [x] `[A]` `F.BZ.YEARLY` luôn lấy năm hiện tại trong khi `F.ZW.HOROSCOPE` theo năm xem do người dùng chọn → ngữ cảnh AI lệch năm khi đổi năm xem. Truyền `targetYear` vào `calculateBazi`.
- [x] `[A]` `BaziChart.lunarDateText` chưa áp dụng Dạ Tý (23:30 hiện "27 tháng 9", Tử Vi "28 tháng 9"); hiện chưa hiển thị/gửi AI nên mức độ thấp.
