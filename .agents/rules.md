# Agent Rules — Taibu v2

1. **Một nguồn sự thật:** Trước khi sửa code hoặc kiến trúc, đọc `_docs/00-README.md`, `_docs/01-architecture.md` và `_docs/02-tasks.md`.
2. **Nhãn công việc:**
   - `[A]` Kiến trúc, engine, bảo mật, sửa lỗi khó → chạy Gate 1 + Gate 2 (golden charts) + cập nhật ADR `_docs/04-decisions.md` nếu đổi kiến trúc.
   - `[B]` UI, refactor nhỏ → chạy Gate 1 (`npm test`, `npm run typecheck`, `npm run build`).
   - `[K]` Thêm/sửa quy tắc tri thức → chạy Gate 1 + kiểm tra schema/nguồn/trường phái theo `_docs/05-knowledge-pipeline.md`.
3. **Nguyên tắc vàng:** Mọi phép tính tất định (Can Chi, Thập Thần, Ngũ Hành có trọng số, Vượng/Nhược, TPTC 12 cung, Tuần/Triệt, Tứ Hóa, Lưu Niên) phải nằm trong `src/engine/` (`ChartFacts`), **tuyệt đối không** đẩy sang LLM tự suy đoán.
4. **Cập nhật sau mỗi task:** Tick `[x]` trong `_docs/02-tasks.md` và thêm 1 dòng vào `_docs/03-progress.md` trước khi commit.
