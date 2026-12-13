# Knowledge Pipeline & Quality Gates (`_docs/05..07`)

## 1. Quy tắc chuẩn hóa tri thức (`05-knowledge-pipeline`)
- Chỉ lưu **nguyên lý tổng quát**, tuyệt đối không nhét ca nghiệm lý cụ thể vào `public/knowledge.md`.
- Mọi quy tắc phải gắn nhãn trường phái: `[Nam Phái]`, `[Bắc Phái]`, `[Tử Bình Chân Thuyên]`, hoặc `[Đối chiếu]`.
- Dung lượng `public/knowledge.md` giữ dưới **12.000 ký tự**.

## 2. Hợp đồng đầu ra AI (`06-ai-contract`)
- Ngôn ngữ: **100% tiếng Việt chuẩn**, không chữ Hán/Nhật/Hàn, không LaTeX thô (`$\rightarrow$`, `\textbf{}`).
- Chỉ trích dẫn sao/cung chiếu theo đúng các Fact ID (`F.BZ.*`, `F.ZW.*`) đã tính trong `ChartFacts`.
- `src/engine/outputLinter.ts` kiểm tra và làm sạch đầu ra AI: chuyển LaTeX → Unicode, chữ Hán → Hán-Việt (`hanVietSanitizer.ts`), cảnh báo phần chưa chuyển được.
- Prompt luôn kết thúc bằng `OUTPUT_CONTRACT_PROMPT` (`src/engine/promptBuilder.ts`): tiếng Việt thuần, Thập Thần chỉ chép `[F.BZ.TEN_GODS]`, chiếu/hội chỉ theo `[F.ZW.TPTC.*]`, Mệnh/Thân theo `[F.ZW.MENH_THAN]`, trích Fact ID.

## 3. Quality Gates (`07-quality-gates`)
- **Gate 1:** `npm test` + `npm run typecheck` + `npm run build` + `cargo test` (bắt buộc qua CI).
- **Gate 2:** Golden charts — `src/engine/__tests__/engines.test.ts` + 60 ca `src/eval/__tests__/goldenCharts.test.ts` (golden JSON `src/eval/goldens/`, bất biến, mốc độc lập). Khi engine đổi có chủ đích: duyệt diff rồi `npx vitest run -u`, sau đó `npm run eval:crosscheck` (cần `pip install sxtwl`) phải đạt 60/60.
- **Gate 3:** Hợp đồng đầu ra AI — `src/engine/aiOutputEval.ts` (`evaluateAiOutput`), test offline `src/eval/__tests__/aiOutputEval.test.ts` với golden output `src/eval/fixtures/*.golden.md`; eval live `npm run eval:ai` (biến `EVAL_*`, báo cáo trong `eval-reports/`, ngưỡng đạt mặc định 90%).
