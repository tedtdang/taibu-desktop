# TAIBU DESKTOP — COMPLETE AI HANDOFF BLUEPRINT

> **Last updated:** 2026-12-12 · **Base commit:** tip of `main` (check `git log -1`) · **Status:** Clean, green tests, live on GitHub Pages
> **Purpose:** Single self-contained document giving any AI coding agent complete context to take over, maintain, audit, and extend `taibu-desktop`.

---

## 1. Project Identity & Live Endpoints

| Item | Value |
|---|---|
| **Product** | **Thái Bốc — Tử Vi & Bát Tự Desktop** (`taibu-desktop`, v0.1.0) |
| **Dual Target** | Windows Desktop app (**Tauri v2**) + Static Web App (**GitHub Pages**) from one codebase |
| **Primary Git Repo (Local)** | `C:\Users\dtngh\.gemini\antigravity\scratch\taibu-desktop` |
| **Google Drive Mirror** | `G:\My Drive\Dev_Workspace\taibu-desktop` (excludes `node_modules`, `src-tauri/target`, `dist`, `.superpowers`) |
| **GitHub Repository** | `https://github.com/tedtdang/taibu-desktop` (branch: `main`) |
| **Live Web App URL** | `https://tedtdang.github.io/taibu-desktop/` |
| **Cloudflare Worker Proxy** | `https://taibu-proxy.dtnghia1987.workers.dev` (Secret: `OPENROUTER_API_KEY`) |
| **Default AI Model** | `gemini-3.6-flash` via the Worker proxy (keyless for end users), auto-fallback to OpenRouter free models (ADR-007). Users still on the old `google/gemma-4-31b-it:free` proxy default are migrated by `migrateSettings()`. |
| **Companion Local Skill** | `C:\Users\dtngh\.gemini\config\skills\tu-vi-bat-tu-analyst\references\` (5 Markdown files) |
| **Weekly Gmail Automation** | `C:\Users\dtngh\.gemini\config\sidecars\weekly-tuvi-battu-gmail-sync\sidecar.json` (`CRON_TZ=America/Chicago 0 8 * * 0`, account `dtnghia1987@gmail.com`) |

---

## 2. Architecture (5-Layer Deterministic-First Design)

**Golden Rule:** *If a statement in an astrological reading can be computed by code, code must compute it first and the AI must cite its Fact ID.*

```mermaid
flowchart TD
    IN["BirthInput (date, hour, minute, gender, isLunar, isLeapMonth)"] --> L1
    subgraph L1["L1. Deterministic Engine"]
        BZ["src/engine/bazi.ts (lunar-javascript, Tiết Khí, sect=1)"]
        ZW["src/engine/ziwei.ts (iztro, Âm lịch, Tuần/Triệt, Thái Tuế)"]
        TR["src/engine/translations.ts (Can/Chi/Stars/Solar Terms/Nạp Âm VI)"]
    end
    L1 --> L2["L2. Facts Layer: src/engine/chartFacts.ts → ChartFacts (F.BZ.*, F.ZW.*)"]
    L2 --> L4
    L3["L3. Knowledge: public/knowledge.md + src/engine/knowledgeBase.ts + user customKnowledge"] --> L4
    subgraph L4["L4. AI Orchestration"]
        CTX["src/engine/contextBuilder.ts (Full 12-palace TPTC + weighted elements + Fact IDs)"]
        LINT["src/engine/outputLinter.ts (LaTeX cleanup + CJK warning)"]
        CHAT["src/components/ChatPanel.tsx"]
    end
    L4 --> L5
    subgraph L5["L5. Dual Transport"]
        WEB["Browser fetch() SSE (src/lib/tauriApi.ts)"]
        RUST["Tauri v2 reqwest SSE (src-tauri/src/ai.rs)"]
        WORKER["Cloudflare Worker (cloudflare-worker/worker.js)"]
    end
    WEB --> WORKER
    RUST --> WORKER
    WORKER --> OR["OpenRouter (:free models only)"]
```

---

## 3. Complete Repository Map

### Documentation & Rules (Single Source of Truth)
- `.agents/rules.md` — Mandatory rules and task labels (`[A]`, `[B]`, `[K]`) for AI agents.
- `_docs/00-README.md` — Docs index.
- `_docs/01-architecture.md` — 5-layer architecture summary.
- `_docs/02-tasks.md` — P0–P5 task checklist with DoD.
- `_docs/03-progress.md` — Chronological changelog.
- `_docs/04-decisions.md` — ADR-001 through ADR-004.
- `_docs/05-knowledge-pipeline.md` — Knowledge schema, AI output contract, and quality gates.
- `_docs/HANDOFF-BLUEPRINT.md` — This file.
- `docs/archive/superpowers/` — Historical initial spec & plan (archived, do **not** treat as active truth).

### Frontend & Engines (`src/`, `public/`)
- `src/types/chart.ts` — Core TypeScript interfaces (`BirthInput`, `Profile`, `BaziChart`, `ZiweiChart`, `AppSettings`, `ChatMessage`, `AiProvider`).
- `src/types/lunar-javascript.d.ts` — Module declaration for `lunar-javascript`.
- `src/engine/translations.ts` — Full Vietnamese mappings (Can, Chi, Ngũ Hành, Thập Thần, 12 Trường Sinh, 12 Cung, Chính/Phụ Tinh including `空亡`, 24 Tiết Khí, 30 Nạp Âm).
- `src/engine/bazi.ts` — `calculateBazi(input: BirthInput, targetYear?: number): BaziChart` using `lunar-javascript`. Validates lunar leap months via `LunarYear.fromYear(y).getLeapMonth()`, uses `setSect(1)`, computes `stemTenGod` for Đại Vận via `LunarUtil.SHI_SHEN` (index arithmetic was wrong for yin day masters — fixed 2026-12-12), `elementCounts` (8 exposed), `weightedElementCounts` (Thiên Can + Nguyệt Lệnh + Tàng Can), and `yearlyYear`/`yearlyGanZhi` (Lưu Niên of the selected target year, same as Tử Vi).
- `src/engine/ziwei.ts` — `calculateZiwei(input: BirthInput, targetYear?: number): ZiweiChart` using `iztro` (`yearDivide: 'normal'`, `horoscopeDivide: 'normal'`, `fixLeap: true`). Computes Vietnamese **Tuần** (2 adjacent palaces), **Triệt** (2 adjacent palaces), and **Vòng Thái Tuế** (12 fixed stars).
- `src/engine/chartFacts.ts` — `buildChartFacts(bazi, ziwei): ChartFacts` producing `F.BZ.STRENGTH` (Vượng/Trung bình/Nhược + score), `F.BZ.INTERACTIONS` (Lục hợp, Lục xung, Tam hợp, Bán hợp, Tam hình), `F.BZ.TEN_GODS` (10 stems), `F.BZ.YEARLY` (target year), `F.ZW.MENH_THAN`, `F.ZW.NGU_HANH` (Bản mệnh ↔ Cục ↔ 12 palaces), `F.ZW.PHI_HOA` (flying mutagens per palace stem, ADR-006), and `F.ZW.TPTC.<Chi>` for **all 12 palaces**.
- `src/engine/contextBuilder.ts` — `buildChartContext(profile, bazi, ziwei): string` serializing `ChartFacts` + both charts into structured Vietnamese Markdown for AI prompts.
- `src/engine/knowledgeBase.ts` — Built-in `CLASSIC_KNOWLEDGE_PROMPT` (language rules, TPTC rule, conflict-handling rule, Nam Phái + Bắc Phái Tứ Hóa essentials).
- `src/engine/outputLinter.ts` — `lintAiOutput(text)` stripping raw LaTeX arrows/commands/HTML `<br>` and flagging any CJK characters.
- `src/lib/buildInfo.ts` — Build-time versions (`__APP_VERSION__`, `__IZTRO_VERSION__`, `__LUNAR_JS_VERSION__` via Vite `define` in `vite.config.ts`), FNV-1a knowledge fingerprint, and `formatPrintFooter()` for the PDF footer. Tests in `src/lib/__tests__/buildInfo.test.ts` (4).
- `src/engine/promptBuilder.ts` — `buildSystemPrompt()` shared by `ChatPanel` and the live eval (identical prompts); ends with `OUTPUT_CONTRACT_PROMPT` (strict output rules, placed last on purpose).
- `src/engine/hanVietSanitizer.ts` — converts leaked Chinese terms to Hán-Việt using all `translations.ts` maps + general terms, then strips any remaining Han/Kana/Hangul from displayed text (reported as `removedChars`); run inside `lintAiOutput`.
- `src/engine/ruleMatcher.ts` — `selectRules()` filtering `public/knowledge.bundle.json` (built from `knowledge/rules/*.md` via `scripts/build-knowledge.mjs`) by chart facts/stars when `knowledgeMode === "structured"`.
- `src/engine/chatBudget.ts` — `trimChatHistory()` enforcing a 24,000-char budget on chat history sent to AI while keeping the final user message intact.
- `src/engine/palacePrompt.ts` — per-palace 4-step analysis: `buildPalaceDigest()` (VCD borrowing, Lục Cát/Sát, natal Tứ Hóa, Phi Hóa out/in, Kỵ xung, TPTC) and `buildPalaceAnalysisPrompt()`; ChatPanel "Luận cung…" select sends it as hidden `ChatMessage.apiContent`.
- `src/engine/elements.ts` — Ngũ hành sinh/khắc relation + Vietnamese description.
- `src/engine/tenGods.ts` — element/polarity Ten God rule used for `F.BZ.TEN_GODS` and the evaluator.
- `src/engine/aiOutputEval.ts` — `evaluateAiOutput(text, {bazi, ziwei, facts})`: Gate 3 contract checker (CJK, LaTeX, unknown Fact IDs, wrong pillar/Nhật chủ/Cục/Thập Thần/cung Thân/Phi Hóa (`WRONG_PHI_HOA`), Vượng/Nhược contradicting `F.BZ.STRENGTH`, TPTC violations incl. "hội tụ", 4-section structure).
- `src/eval/` — 60-case eval suite: `cases.ts` (Lập Xuân, Tiết, Tết gap, Dạ Tý/Tảo Tý, leap months, hour edges, 1901–2099, gender pairs), `snapshot.ts`, `goldens/case-NNN.json`, `fixtures/*.golden.md` (golden AI outputs), tests in `__tests__/` (149).
- `scripts/eval/crosscheck_sxtwl.py` — independent cross-check of goldens vs `sxtwl` (60/60). `scripts/eval/live-ai.eval.ts` + `vitest.live.config.ts` — live model eval (`npm run eval:ai`).
- `src/engine/__tests__/engines.test.ts` — 9 Vitest tests (golden charts, Lập Xuân vs Tết boundary, 23:30 rollover, leap month validation, weighted elements, real Đại Vận Ten God, 12-palace TPTC, `outputLinter`).
- `src/lib/tauriApi.ts` — Dual-mode API bridge (Tauri `invoke` vs Web `localStorage` + `fetch()` SSE). Handles `DEFAULT_PROXY_URL`, `isBuiltInProxy()`, `loadDynamicKnowledge()`, `fetchAvailableModels()` (sorts Gemini `flash`/`pro` first and OpenRouter `:free` first), `streamAiChat()` (reads `X-Taibu-Model` header / Rust `Model` event).
- `src/lib/profileBackup.ts` — JSON v1 profile export/import with schema/date validation and duplicate handling (281 frontend tests total).
- `src/lib/modelNames.ts` — `formatModelName()` mapping model IDs to friendly Vietnamese labels for `ChatPanel`.
- `src/components/Sidebar.tsx` — Profile list, search, edit/delete (`print:hidden`).
- `src/components/ProfileModal.tsx` — Create/edit profile form with solar/lunar toggle, leap-month helper hint & validation, local birth hour/minute, GMT dropdown (`GMT-12`..`GMT+14`, stored in `profile.gmt`), and free-text `profile.note` (migrated from legacy notes via `src/lib/profileMigration.ts`).
- `src/components/ZiweiBoard.tsx` — Traditional 4×4 12-palace grid with center Thiên Bàn, **3-column sub-star layout** (left: good, center: neutral, right: bad), `TUẦN`/`TRIỆT` badges, target year input.
- `src/components/BaziBoard.tsx` — 4-pillar board, Tàng Can, Thập Thần, Nạp Âm, Five Elements bars, Đại Vận strip.
- `src/components/ChatPanel.tsx` — Streaming Markdown chat, quick prompts, injects `systemPrompt + CLASSIC_KNOWLEDGE_PROMPT + public/knowledge.md + customKnowledge + chartContext`, applies `lintAiOutput` (`print:hidden`).
- `src/components/SettingsModal.tsx` — Provider selector (`openrouter`, `openai`, `gemini`, `anthropic`, `custom`), live model list fetcher, Gemini model format warning, **clean-input Knowledge Base importer** (paste note, multi-file `.md`/`.txt` upload, web URL fetch with GitHub `blob`→`raw` rewrite; clears input after save while keeping `savedKnowledge` persisted).
- `src/App.tsx` — 3-column layout, explicit chart error display with "Sửa hồ sơ" button, A4 landscape **PDF export** (`window.print()`) including **both the active chart and full AI interpretation**, plus a print-only version footer (app/engine versions, knowledge fingerprints, print time refreshed on `beforeprint`). Loads `knowledge.md` once and passes it to `ChatPanel`.
- `src/index.css` — Tailwind v4, Vietnamese-safe font stack (`Segoe UI`, `system-ui`), `@media print` A4 landscape color-preserving rules.
- `public/knowledge.md` — Dynamically fetched at runtime (`./knowledge.md`). Kept clean, school-tagged, and under **12,000 characters**.

### Desktop Backend & Infra (`src-tauri/`, `cloudflare-worker/`, `.github/`, `scripts/`)
- `src-tauri/src/ai.rs` — Rust `reqwest` SSE streaming proxy (`send_ai_chat`, `list_provider_models`), strips Gemini `models/` prefix, allows empty `api_key` when `base_url` matches `taibu-proxy.dtnghia1987.workers.dev`. Includes 4 Rust unit tests.
- `src-tauri/src/storage.rs` — Reads/writes JSON in `app_data_dir` (`profiles.json`, `settings.json`, `chats/<id>.json`). Safely returns defaults on missing/corrupt files.
- `src-tauri/src/lib.rs` — Registers all 8 Tauri commands.
- `src-tauri/tauri.conf.json` — Tauri v2 config (`identifier: com.taibu.desktop`, `devUrl: http://localhost:1420`, `frontendDist: ../dist`, NSIS target).
- `cloudflare-worker/worker.js` — Locked-down OpenRouter proxy:
  - CORS allowlist: `https://tedtdang.github.io`, `http://localhost:1420`, `http://localhost:4173`, `http://127.0.0.1:1420`, `tauri://localhost`, `http://tauri.localhost`.
  - Paths allowed: `GET /models`, `POST /chat/completions` only.
  - Models allowed: `*:free`, `openrouter/free`, and `gemini-*` when the `GEMINI_API_KEY` secret is set (ADR-007).
  - `gemini-*` → Gemini OpenAI-compatible API (`reasoning_effort: minimal`, `max_tokens <= 8192`); on 429/5xx/network error tries `GEMINI_FALLBACK_MODELS` (default `gemini-3.7-flash`, `gemini-3.8-flash`; retried with `reasoning_effort: low` if a model rejects "minimal"), then `FALLBACK_MODELS` (default Gemma 4 free → Nemotron 3 Ultra free), all before streaming. `X-Taibu-Model` header names the model that answered.
  - Caps OpenRouter `max_tokens <= 4096`. Tests: `cloudflare-worker/worker.test.js` (in `npm test`).
- `.github/workflows/deploy.yml` — Runs `verify` (`npm install`, `npm test`, `npm run typecheck`, `npm run build`) and `rust` (`cargo test` on `ubuntu-latest` + `windows-latest`, including `--include-ignored` on Windows) on pushes/PRs to `main`, then `deploy` to GitHub Pages on `main`.
- `.github/workflows/release.yml` — Builds Windows NSIS `.exe` via `tauri-apps/tauri-action@v1` on `v*.*.*` tags (creates Draft Release `Taibu Desktop vX.Y.Z` after verifying tag matches `package.json`, `tauri.conf.json`, `Cargo.toml`) or `workflow_dispatch` (uploads `.exe` artifact). Release flow: `npm run version:bump -- X.Y.Z` → commit → `git tag vX.Y.Z` → `git push origin main --tags` → inspect Draft Release → publish.
- `scripts/setup-windows.ps1` — Auto-installs `Rustlang.Rustup` and `Microsoft.VisualStudio.2022.BuildTools` (`VCTools`) via `winget --source winget`.

---

## 4. Locked-In Domain & Output Rules (Do Not Break)

1. **Birth time:** Local clock time only (no longitude / True Solar Time math).
2. **Bát Tự calendar:** Solar-term (`Tiết Khí`) via `lunar-javascript`.
3. **Tử Vi calendar:** Lunar (`yearDivide: 'normal'`, `horoscopeDivide: 'normal'`, `fixLeap: true`) via `iztro`.
4. **Late Zi (23:00–23:59):** Both engines roll over to the next day (`sect = 1` in `bazi.ts`, `timeIndex = 12` in `ziwei.ts`). Verified against `1987-11-18 23:30` → `Đinh Mão – Tân Hợi – Nhâm Thân – Canh Tý`.
5. **Vietnamese Tử Vi additions:** Tuần and Triệt each cover 2 adjacent palaces; Vòng Thái Tuế 12 stars fixed by lunar year branch; sub-stars displayed in 3 columns (good left, neutral center, bad right).
6. **Tam Phương Tứ Chính (TPTC):** Only Bản cung + 2 Tam hợp + Đối cung shine on a palace. Never claim Phúc Đức / Phu Thê stars shine on Mệnh.
7. **AI Language & Format:** 100% Vietnamese (Hán-Việt terms), zero Chinese/Japanese/Korean characters, zero raw LaTeX (`$\rightarrow$`, `\textbf{}`), use Unicode `→`.
8. **Knowledge Updates:**
   - Never blindly overwrite existing rules.
   - Tag school differences (`[Nam Phái]`, `[Bắc Phái]`, `[Tử Bình Chân Thuyên]`, `[Trích Thiên Tủy]`).
   - Mark same-school direct contradictions as `[Hai quan điểm cần đối chiếu]`.
   - Never override app technical conventions (23:00 rollover, Tiết Khí vs Lunar).
   - Keep `public/knowledge.md` consolidated under **12,000 chars**; route long case studies to `tu-vi-bat-tu-analyst/references/case_studies.md`.

---

## 5. Build, Test & Deploy Commands

All commands run from `C:\Users\dtngh\.gemini\antigravity\scratch\taibu-desktop` (Windows PowerShell 5.1 — use `;` instead of `&&`; `git push` emits progress on stderr):

```powershell
# Frontend Gate 1 & 2
npm install
npm test
npm run typecheck
npm run build

# Rust Gate 1 (ensure $env:USERPROFILE\.cargo\bin is on PATH)
cargo test --manifest-path src-tauri/Cargo.toml

# Eval suite (see _docs/05-knowledge-pipeline.md)
npx vitest run -u               # only after reviewing an intentional golden diff
pip install sxtwl; npm run eval:crosscheck
npm run eval:ai                 # live model; EVAL_LIMIT=5, EVAL_MODEL="a,b" (fallback list), EVAL_BASE_URL, EVAL_API_KEY; EVAL_RESCORE=eval-reports/<dir> re-checks saved outputs offline; EVAL_PALACE="Quan Lộc" uses the 4-step palace prompt; Gemini direct: EVAL_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai (sends reasoning_effort)

# Build Windows desktop installer (NSIS ~3.00 MiB)
npx tauri build

# Push (triggers CI verify + GitHub Pages deploy)
git push
```

Current verified baseline (tip of `main`):
- `npm test`: **251/251 passed**
- `npm run typecheck`: **0 errors**
- `npm run build`: **success** (~1.28 MB bundle, ~408 KB gzip)
- `cargo test`: **4/4 passed**

---

## 6. Pending Verification & Next Backlog

1. **Live Cloudflare Worker deployment (verified 2026-12-14):** Confirm the latest `cloudflare-worker/worker.js` (Gemini + fallback, ADR-007) has been pasted and **Deployed** inside Cloudflare Dashboard → `taibu-proxy` → `</> Edit code`, and that `OPENROUTER_API_KEY` Secret is configured.
2. **Verify Automation Enablement:** Confirm `Weekly Tử Vi & Bát Tự Knowledge Sync` is toggled **Enabled** in Antigravity Automations Dashboard.
3. **Open Tasks in `_docs/02-tasks.md`:**
   - `[K]` Run `npm run eval:ai` locally and record the baseline (proxy is unreachable from cloud agents).
   - `[A]` Apply Dạ Tý to `BaziChart.lunarDateText` (see P6 in `02-tasks.md`).
   - `[B]` Surface `evaluateAiOutput` findings in `ChatPanel`.
   - `[A]` Set up Windows `.exe` code signing via GitHub Actions.
4. **Optional Improvements Identified in Audit:**
   - ~~Split `src/engine/knowledgeBase.ts` / `public/knowledge.md` into structured YAML-front-matter rule files compiled into `knowledge.bundle.json` (with `ruleMatcher` filtering only relevant rules per chart to save tokens).~~ (Done: `knowledge/rules/*.md` + `scripts/build-knowledge.mjs` + `src/engine/ruleMatcher.ts`, opt-in via `knowledgeMode`)
   - ~~Move desktop API key storage from plain-text `settings.json` to OS keychain.~~ (Done: `src-tauri/src/storage.rs` via `keyring` v3 on Windows/macOS only; other platforms keep the key in `settings.json` because keyring v3 falls back to a non-persistent mock store)
   - ~~Add per-IP rate limiting (e.g., Cloudflare Rate Limiting rule) on `taibu-proxy`.~~ (Done: `cloudflare-worker/worker.js` — `env.RATE_LIMITER` binding via `wrangler` `ratelimits`, or best-effort per-isolate memory limiter via `RATE_LIMIT_PER_10MIN`, default 20 req / 10 min; per Cloudflare Workers Rate Limiting docs, `ratelimits` bindings are declared in `wrangler.jsonc`/`wrangler.toml`, while Dashboard only inspects bindings/analytics)
   - ~~Separate `gmt` into a dedicated field on `BirthInput` instead of reusing `profile.note`.~~ (Done: `Profile.gmt` + `src/lib/profileMigration.ts`)
   - ~~Add token budget / rolling summary for long AI chat histories.~~ (Done: `src/engine/chatBudget.ts`)

---

## 7. First 3 Steps for the Next AI Agent

1. Read `.agents/rules.md`, `_docs/01-architecture.md`, and `_docs/02-tasks.md`.
2. Run `git status`, `git log -n 5 --oneline`, and `npm test` to confirm clean baseline.
3. For any change: update `_docs/02-tasks.md` (`[x]`) + `_docs/03-progress.md` (+ `_docs/04-decisions.md` if architectural), pass Gate 1 (`npm test`, `npm run typecheck`, `npm run build`, and `cargo test` if touching `src-tauri/`), commit, push to `main`, and mirror to `G:\My Drive\Dev_Workspace\taibu-desktop`.
