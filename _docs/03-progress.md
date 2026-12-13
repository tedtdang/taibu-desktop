# Nhật Ký Tiến Độ (`_docs/03-progress.md`)

- `2026-11-26`: Khởi tạo `taibu-desktop` (Tauri v2 + React 19 + `iztro` + `lunar-javascript`), engine Bát Tự & Tử Vi, Rust storage & AI streaming.
- `2026-11-27`: Hỗ trợ Web App (GitHub Pages), xuất PDF kèm luận giải AI, Tuần–Triệt & Vòng Thái Tuế Việt Nam, phụ tinh 3 cột, múi giờ GMT dropdown, TPTC trong ngữ cảnh AI.
- `2026-12-01`: Sửa validation tháng nhuận âm lịch, thêm OpenRouter (`google/gemma-4-31b-it:free`), Cloudflare Worker proxy, kho tri thức bổ sung.
- `2026-12-02`: Automation đồng bộ Gmail Chủ Nhật 8:00 AM kèm quy tắc chống mâu thuẫn & nén <12k ký tự.
- `2026-12-03`: Việt hóa 30 Nạp Âm, ép AI xuất 100% tiếng Việt.
- `2026-12-06`: Áp dụng Blueprint v2 — thống nhất `_docs/`, khóa Worker proxy, sửa Rust proxy key rỗng, CI gate, sửa `stemTenGod` Đại Vận, thêm `ChartFacts` (Ngũ Hành trọng số, Vượng/Nhược, tương tác Địa Chi, TPTC 12 cung), làm sạch `knowledge.md` và thêm `outputLinter.ts`.
- `2026-12-12`: Footer bản in PDF hiển thị phiên bản app, `iztro`, `lunar-javascript` (nhúng lúc build qua Vite `define`) và dấu vân tay FNV-1a của tri thức thực gửi cho AI (lõi `CLASSIC_KNOWLEDGE_PROMPT`, `knowledge.md`, tri thức tùy chỉnh) + thời điểm in (`src/lib/buildInfo.ts`, 4 test mới). `knowledge.md` được tải 1 lần ở `App.tsx` và truyền xuống `ChatPanel`.
- `2026-12-12`: Bộ eval 60 ca (`src/eval/`): golden lá số khóa toàn bộ Bát Tự + Tử Vi + TPTC (Gate 2), bất biến (14 chính tinh, Tứ Hóa gốc, Tuần/Triệt liền kề, 12 Thái Tuế, không chữ Hán), đối chiếu độc lập Tứ Trụ + Âm lịch với `sxtwl` khớp 60/60. Thêm `evaluateAiOutput` (Gate 3: chữ Hán, LaTeX, Fact ID bịa, sai trụ/Nhật chủ/Cục, Vượng/Nhược ngược Facts, vi phạm TPTC) với 2 golden output AI + 13 biến thể lỗi, runner live `npm run eval:ai`, gom prompt vào `promptBuilder.ts`. Sửa lộ chữ Hán `大限`/`童限` → Đại Hạn/Đồng Hạn. 162 test.
- `2026-12-12`: Đồng bộ `F.BZ.YEARLY` với năm xem: `calculateBazi(input, targetYear?)` trả `yearlyYear` + `yearlyGanZhi` (thay `currentYearGanZhi`), `App.tsx` truyền `targetYear` cho cả hai engine, ngữ cảnh AI ghi "Lưu Niên năm <năm>". Golden 60 ca chỉ đổi tên khóa, `sxtwl` vẫn 60/60. 163 test.
