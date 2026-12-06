# Kiến Trúc Đích Taibu v2

## 1. Năm lớp xử lý
1. **L1. Engine (`src/engine/bazi.ts`, `src/engine/ziwei.ts`):** Tính toán tất định bằng `lunar-javascript` (Bát Tự Tiết Khí, đổi ngày từ `23:00`) và `iztro` (Tử Vi Âm Lịch + Tuần/Triệt & Vòng Thái Tuế Việt Nam).
2. **L2. Facts Layer (`src/engine/chartFacts.ts`):** Sinh `ChartFacts` JSON gồm:
   - Bát Tự: điểm Ngũ Hành có trọng số (Can + Chi + Tàng Can + Nguyệt Lệnh), đánh giá Vượng/Nhược kèm điểm, tương tác Địa Chi (Tam Hội/Tam Hợp/Lục Hợp/Lục Xung/Tam Hình), Đại Vận kèm Thập Thần thật, Lưu Niên hiện tại.
   - Tử Vi: Tam Phương Tứ Chính đầy đủ **cả 12 cung**, Tứ Hóa gốc/Đại Hạn/Lưu Niên, Tuần/Triệt, Vòng Thái Tuế.
   - Mỗi fact có ID ổn định (`F.BZ.*`, `F.ZW.*`).
3. **L3. Knowledge (`public/knowledge.md`, `src/engine/knowledgeBase.ts`):** Chỉ chứa nguyên lý tổng quát có gắn nhãn trường phái (`[Nam Phái]`, `[Bắc Phái]`, `[Tử Bình Chân Thuyên]`), tách biệt khỏi ca nghiệm lý.
4. **L4. AI Orchestration (`src/engine/contextBuilder.ts`, `src/engine/outputLinter.ts`, `src/components/ChatPanel.tsx`):** Ghép prompt theo hợp đồng + kiểm tra đầu ra (chặn chữ Hán, LaTeX thô).
5. **L5. Transport (`src-tauri/src/ai.rs`, `src/lib/tauriApi.ts`, `cloudflare-worker/worker.js`):** Desktop gọi qua Rust proxy; Web gọi trực tiếp hoặc qua Worker khóa chặt CORS/path/model.
