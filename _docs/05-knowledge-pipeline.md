# Knowledge Pipeline & Quality Gates (`_docs/05..07`)

## 1. Quy tắc chuẩn hóa tri thức (`05-knowledge-pipeline`)
- Chỉ lưu **nguyên lý tổng quát**, tuyệt đối không nhét ca nghiệm lý cụ thể vào `public/knowledge.md`.
- Mọi quy tắc phải gắn nhãn trường phái: `[Nam Phái]`, `[Bắc Phái]`, `[Tử Bình Chân Thuyên]`, hoặc `[Đối chiếu]`.
- Dung lượng `public/knowledge.md` giữ dưới **12.000 ký tự**.

## 2. Hợp đồng đầu ra AI (`06-ai-contract`)
- Ngôn ngữ: **100% tiếng Việt chuẩn**, không chữ Hán/Nhật/Hàn, không LaTeX thô (`$\rightarrow$`, `\textbf{}`).
- Chỉ trích dẫn sao/cung chiếu theo đúng các Fact ID (`F.BZ.*`, `F.ZW.*`) đã tính trong `ChartFacts`.
- `src/engine/outputLinter.ts` kiểm tra và làm sạch/cảnh báo đầu ra AI.

## 3. Quality Gates (`07-quality-gates`)
- **Gate 1:** `npm test` + `npm run typecheck` + `npm run build` + `cargo test` (bắt buộc qua CI).
- **Gate 2:** Golden charts test trong `src/engine/__tests__/engines.test.ts` (khóa cứng output Bát Tự, Tử Vi, TPTC 12 cung, Vượng/Nhược).
- **Gate 3:** Eval đầu ra AI với `outputLinter`.
