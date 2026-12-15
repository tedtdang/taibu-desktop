# Architecture Decision Records (ADR)

## ADR-001: Tauri v2 + Web Dual-Target
- **Quyết định:** Một codebase React + TypeScript chạy cả Desktop (Tauri v2) và Web (GitHub Pages).
- **Lý do:** Tối ưu chi phí bảo trì, dùng chung 100% engine và UI.

## ADR-002: Quy ước lịch và giờ Dạ Tý (23:00–23:59)
- **Quyết định:** Bát Tự dùng lịch Tiết Khí; Tử Vi dùng lịch Âm (`yearDivide: 'normal'`, `fixLeap: true`); cả hai cùng đổi ngày lúc `23:00` (`sect = 1`) để đồng bộ.
- **Lý do:** Đã đối chiếu thực tế trên lá số mẫu (`18/11/1987 23:30` → `Nhâm Thân – Canh Tý`).

## ADR-003: Cloudflare Worker Proxy khóa chặt
- **Quyết định:** Worker chỉ cho phép CORS từ `tedtdang.github.io` và `localhost`, chỉ mở `/models` và `/chat/completions`, chỉ cho phép model `:free` khi dùng key chung, giới hạn `max_tokens`.
- **Lý do:** Ngăn chặn lạm dụng open proxy đốt quota OpenRouter.

## ADR-004: Facts Layer tất định (`ChartFacts`)
- **Quyết định:** Mọi số liệu suy luận cơ bản (điểm Ngũ Hành trọng số, Vượng/Nhược, Thập Thần Đại Vận, tương tác Địa Chi, TPTC cả 12 cung) phải do code tính và gắn Fact ID trước khi gửi AI.
- **Lý do:** Loại bỏ ảo giác toán học và nhầm lẫn cung chiếu của LLM.

## ADR-005: Bộ eval 3 tầng cho lá số & đầu ra AI
- **Quyết định:** (1) 60 golden lá số dạng JSON (`src/eval/goldens/`, cập nhật bằng `npx vitest run -u` sau khi duyệt diff) + bất biến cấu trúc, đóng băng thời gian `2026-06-15` và năm xem `2026`; (2) đối chiếu độc lập bằng `sxtwl` (`npm run eval:crosscheck`, không chạy trong CI); (3) `evaluateAiOutput` chấm đầu ra AI theo `ChartFacts` — lỗi `error` làm trượt, `warning` chỉ báo. Golden output AI là văn bản mẫu viết tay đạt 0 lỗi; eval live chỉ chạy thủ công vì phụ thuộc mạng và model miễn phí không tất định.
- **Lý do:** Golden sinh từ chính code chỉ khóa hồi quy; cần nguồn độc lập để xác nhận đúng. LLM không tất định nên không so khớp nguyên văn mà kiểm tra theo hợp đồng.

## ADR-006: Phi Hóa dùng bảng Tứ Hóa của `iztro`
- **Quyết định:** Phi Hóa theo Can cung lấy từ `getMutagensByHeavenlyStem` của `iztro` — cùng bảng engine dùng cho Tứ Hóa gốc (Mậu: Khoa Hữu Bật; Canh: Khoa Thái Âm, Kỵ Thiên Đồng; Nhâm: Khoa Tả Phụ). Bản mệnh Tử Vi lấy Nạp âm theo năm âm lịch (Tết), khác trụ năm Bát Tự (Lập Xuân).
- **Lý do:** Các phái ghi khác nhau ở Mậu/Canh/Nhâm; dùng một bảng duy nhất để Phi Hóa luôn nhất quán với Tứ Hóa gốc hiển thị trên lá số. Muốn đổi phái phải đổi cả hai cùng lúc và cập nhật golden.

## ADR-007: Proxy dùng Gemini làm mặc định, tự chuyển về OpenRouter miễn phí
- **Quyết định:** Worker định tuyến model `gemini-*` tới Gemini API (endpoint tương thích OpenAI) bằng secret `GEMINI_API_KEY`, luôn gửi `reasoning_effort: minimal`, `max_tokens` ≤ 8192. Khi Gemini trả 429/5xx hoặc lỗi mạng, worker thử lần lượt `FALLBACK_MODELS` (mặc định `google/gemma-4-31b-it:free`, `nvidia/nemotron-3-ultra-550b-a55b:free`) trước khi trả stream — người dùng không thấy lỗi. Header `X-Taibu-Model` cho biết model thực phục vụ. Lỗi 4xx khác không chuyển dự phòng. Model trả phí vẫn bị chặn.
- **Lý do:** Eval live: Gemini 9/9 ca chấm được đạt, gần như không lộ chữ Hán; Gemma miễn phí thường bị giới hạn. Khóa Gemini miễn phí chỉ ~10 lượt/ngày nên bắt buộc có dự phòng; nếu bật thanh toán cần thêm giới hạn lượt theo IP (backlog).
- **Thứ tự triển khai:** triển khai worker + đặt secret trước, rồi mới gộp nhánh đổi model mặc định của app.
- **Cập nhật 2026-12-14:** Trước khi sang OpenRouter, worker thử thêm `GEMINI_FALLBACK_MODELS` (mặc định `gemini-3.7-flash`, `gemini-3.8-flash` — mỗi model có hạn mức và tải riêng). Model từ chối `reasoning_effort: minimal` (3.7, 3.8 trả HTTP 400 "Thinking level MINIMAL is not supported") được gửi lại với `low` và ghi nhớ trong isolate.

### Cập nhật ADR-007 (2026-12-14): Giới hạn lượt theo IP trong Worker
- `POST /chat/completions` áp dụng giới hạn theo `CF-Connecting-IP` (mặc định `"unknown"`): ưu tiên binding `env.RATE_LIMITER` nếu có, dự phòng bộ đếm cửa sổ trượt trong bộ nhớ isolate (`RATE_LIMIT_PER_10MIN`, mặc định `20` lượt / 10 phút, `"0"` để tắt; mang tính cố gắng tối đa, không toàn cục). `OPTIONS` và `GET /models` không bị giới hạn.

### ADR-008 (2026-12-15): Tri thức có cấu trúc (`knowledge/rules/*.md`) và công tắc `knowledgeMode`
- **Quyết định:** Lưu tri thức thành từng file Markdown có YAML front matter trong `knowledge/rules/` (`id`, `system`, `status: draft|reviewed`, `priority`, `when`), biên dịch bằng `scripts/build-knowledge.mjs` ra `public/knowledge.bundle.json`, và lọc theo lá số qua `selectRules()` (`src/engine/ruleMatcher.ts`).
- **Công tắc an toàn:** Thêm `knowledgeMode?: "legacy" | "structured"` vào `AppSettings` (mặc định `"legacy"`, giữ nguyên `public/knowledge.md`). Chỉ khi người dùng bật `"structured"` (hoặc `EVAL_KNOWLEDGE=structured` khi eval) thì prompt mới dùng các quy tắc `reviewed` khớp lá số.
