# Taibu Desktop (Tử Vi & Bát Tự) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a native Windows desktop application (`taibu-desktop`) in Vietnamese for Tử Vi Đẩu Số and Bát Tự (Tứ Trụ) chart calculation and AI-powered interpretation with local storage and automated Windows toolchain setup.

**Architecture:** Tauri v2 desktop shell (Rust backend) wrapping a React 19 + Vite + TypeScript + Tailwind v4 frontend. Deterministic chart calculation runs in TypeScript (`iztro` for Tử Vi using lunar calendar; `lunar-javascript` for Bát Tự using solar-term/Tiết Khí calendar) and feeds structured Markdown context to a Rust HTTP streaming proxy (`reqwest`) supporting OpenAI, Gemini, Anthropic, and custom OpenAI-compatible endpoints, with all profiles, chat logs, and API settings persisted as JSON in `%APPDATA%/taibu-desktop/`.

**Architecture Diagram:**

```mermaid
graph TD
    subgraph "Frontend (React 19 + Vite + TS)"
        UI[Sidebar / ZiweiBoard / BaziBoard / ChatPanel]
        ENG_Z[src/engine/ziwei.ts - iztro]
        ENG_B[src/engine/bazi.ts - lunar-javascript]
        CTX[src/engine/contextBuilder.ts]
        UI --> ENG_Z
        UI --> ENG_B
        ENG_Z --> CTX
        ENG_B --> CTX
    end
    subgraph "Tauri v2 Rust Backend (src-tauri)"
        STORE[storage.rs - JSON in app_data_dir]
        AI[ai.rs - reqwest SSE streaming]
    end
    UI -->|invoke| STORE
    CTX -->|invoke + stream channel| AI
    AI -->|HTTPS| LLM[OpenAI / Gemini / Claude / Custom]
```

**Tech Stack:** Tauri v2, Rust, React 19, Vite, TypeScript, Tailwind CSS v4, `iztro`, `lunar-javascript`, `lucide-react`, `react-markdown`, `remark-gfm`, `vitest`, `reqwest`, `tokio`, `serde`.

**Spec:** [2026-11-26-taibu-desktop-design.md](file:///C:/Users/dtngh/.gemini/antigravity/scratch/taibu-desktop/docs/superpowers/specs/2026-11-26-taibu-desktop-design.md)

## Global Constraints

- Target OS: Windows (`x86_64`), WebView2 already installed (`158.0.4370.33`).
- Project root: `C:\Users\dtngh\.gemini\antigravity\scratch\taibu-desktop`.
- Birth time input: local clock time only (no longitude / True Solar Time conversion).
- Calendar rules: Bát Tự uses solar-term (`Tiết Khí`) calendar via `lunar-javascript`; Tử Vi uses lunar calendar (`yearDivide: 'normal'`, `horoscopeDivide: 'normal'`, `fixLeap: true`) via `iztro`.
- No Docker, PostgreSQL, or Redis dependencies; all state stored locally in `%APPDATA%/taibu-desktop/`.
- Use `iztro` (MIT) and `lunar-javascript` (MIT) directly for deterministic calculation; never let the LLM compute Can Chi or star placements.
- Vietnamese UI throughout.

## Review Focus

- **Late Zi hour (23:00–23:59 / Dạ Tý):** Both `bazi.ts` and `ziwei.ts` must handle `hour = 23` cleanly without out-of-range `timeIndex` errors (test in Task 2).
- **Pre-Lập Xuân vs Post-Tết / Post-Lập Xuân boundary (e.g., 2024-02-05 vs 2024-02-10):** Bát Tự must follow Lập Xuân (Tiết Khí) while Tử Vi must follow Tết Âm Lịch (test in Task 2).
- **Lunar leap month (`tháng nhuận`):** `ziwei.ts` must accept `isLeapMonth` / `fixLeap: true` without throwing (test in Task 2).
- **Invalid or missing AI API key / network error:** `ai.rs` must return a clear, non-panicking error message to the UI when HTTP status is non-2xx or API key is empty (test in Task 3).
- **Corrupted or missing local JSON files on first launch:** `storage.rs` must gracefully return empty defaults rather than crashing when `profiles.json` or `settings.json` does not exist yet (test in Task 3).

---

### Task 1: Auto-Setup Windows Toolchain & Scaffold Tauri v2 Project

**Files:**
- Create: `scripts/setup-windows.ps1`
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `index.html`
- Create: `src-tauri/Cargo.toml`
- Create: `src-tauri/tauri.conf.json`
- Create: `src-tauri/build.rs`
- Create: `src-tauri/src/main.rs`
- Create: `src-tauri/src/lib.rs`

**Interfaces:**
- Produces: Working `pnpm test`, `pnpm build`, and `cargo check` inside `C:\Users\dtngh\.gemini\antigravity\scratch\taibu-desktop`.

- [ ] **Step 1: Create `scripts/setup-windows.ps1`**
  Check `winget`, `cargo`/`rustc` (install `Rustlang.Rustup` if missing), and `cl.exe`/`vswhere.exe` (install `Microsoft.VisualStudio.2022.BuildTools` with `--override "--wait --quiet --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"` if missing), then print installed versions.

- [ ] **Step 2: Run `scripts/setup-windows.ps1`**
  Run: `powershell -ExecutionPolicy Bypass -File scripts/setup-windows.ps1`
  Expected: `rustc --version` and `cargo --version` succeed and MSVC Build Tools are present.

- [ ] **Step 3: Initialize frontend + Tauri v2 project files**
  Create `package.json` (with `react`, `react-dom`, `iztro`, `lunar-javascript`, `lucide-react`, `react-markdown`, `remark-gfm`, `@tauri-apps/api`, and devDeps `vite`, `@vitejs/plugin-react`, `typescript`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `@tauri-apps/cli`), `tsconfig.json`, `vite.config.ts`, `index.html`, and minimal `src-tauri/` (`Cargo.toml` with `tauri = "2"`, `reqwest` with `stream` + `json` + `rustls-tls`, `tokio`, `serde`, `serde_json`, `futures-util`).

- [ ] **Step 4: Install npm dependencies and verify Rust + Vite compile**
  Run: `pnpm install && pnpm build && cargo check --manifest-path src-tauri/Cargo.toml`
  Expected: Exit code 0 for all three.

---

### Task 2: Bát Tự & Tử Vi Engines + Context Builder (TDD)

**Files:**
- Create: `src/types/chart.ts`
- Create: `src/engine/bazi.ts`
- Create: `src/engine/ziwei.ts`
- Create: `src/engine/contextBuilder.ts`
- Test: `src/engine/__tests__/engines.test.ts`

**Interfaces:**
- Produces:
  - Types in `src/types/chart.ts`: `Gender = 'male' | 'female'`, `BirthInput`, `Profile`, `BaziChart`, `ZiweiChart`, `AiProvider = 'openai' | 'gemini' | 'anthropic' | 'custom'`, `AppSettings`, `ChatMessage`.
  - `calculateBazi(input: BirthInput): BaziChart` in `src/engine/bazi.ts`
  - `calculateZiwei(input: BirthInput, targetYear?: number): ZiweiChart` in `src/engine/ziwei.ts`
  - `buildChartContext(profile: Profile, bazi: BaziChart, ziwei: ZiweiChart): string` in `src/engine/contextBuilder.ts`

- [ ] **Step 1: Write failing unit tests in `src/engine/__tests__/engines.test.ts`**
  Test:
  1. `calculateBazi` returns 4 pillars (Năm, Tháng, Ngày, Giờ) in Vietnamese, Ngũ Hành counts summing to 8, and Đại Vận list.
  2. `calculateBazi` vs `calculateZiwei` boundary on `2024-02-05` (after Lập Xuân `2024-02-04`, before Tết `2024-02-10`): Bát Tự year pillar is `Giáp Thìn`, while Tử Vi lunar year is still `Quý Mão`.
  3. `hour = 23` (Dạ Tý) produces valid `BaziChart` and `ZiweiChart` without throwing.
  4. `calculateZiwei` with lunar leap month (`isLunar: true, isLeapMonth: true`) produces 12 palaces.
  5. `buildChartContext` outputs Markdown containing profile name, 4 pillars, and Mệnh/Thân palaces.

- [ ] **Step 2: Run tests to verify they fail**
  Run: `pnpm test`
  Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `src/types/chart.ts`, `src/engine/bazi.ts`, `src/engine/ziwei.ts`, and `src/engine/contextBuilder.ts`**
  - `bazi.ts`: Use `Solar.fromYmdHms(...)` or `Lunar.fromYmdHms(...)` -> `getEightChar()`, map Can/Chi/Thập Thần/Ngũ Hành/Nạp Âm/Trường Sinh to Vietnamese, compute Đại Vận via `getYun(genderNum).getDaYun()`.
  - `ziwei.ts`: Map `hour` (0–23) to `iztro` `timeIndex` (`0` for 23:00–00:59 or `12` for late Zi; use `astro.bySolar`/`byLunar` with `fixLeap: true` and `config({ yearDivide: 'normal', horoscopeDivide: 'normal' })`), map 12 palaces, stars, brightness, and `horoscope(targetDate)` to Vietnamese.
  - `contextBuilder.ts`: Format clean Vietnamese Markdown summary of both charts.

- [ ] **Step 4: Run tests to verify they pass**
  Run: `pnpm test`
  Expected: All 5+ tests PASS.

---

### Task 3: Rust Backend — Local Storage & Streaming AI Proxy

**Files:**
- Create: `src-tauri/src/storage.rs`
- Create: `src-tauri/src/ai.rs`
- Modify: `src-tauri/src/lib.rs`

**Interfaces:**
- Produces Tauri commands:
  - `load_profiles() -> Result<Vec<ProfileRecord>, String>`
  - `save_profiles(profiles: Vec<ProfileRecord>) -> Result<(), String>`
  - `load_settings() -> Result<AppSettingsRecord, String>`
  - `save_settings(settings: AppSettingsRecord) -> Result<(), String>`
  - `load_chat_history(profile_id: String) -> Result<Vec<ChatMessageRecord>, String>`
  - `save_chat_history(profile_id: String, messages: Vec<ChatMessageRecord>) -> Result<(), String>`
  - `send_ai_chat(app: AppHandle, request: AiChatRequest, on_event: Channel<AiStreamEvent>) -> Result<(), String>`

- [ ] **Step 1: Write Rust unit tests in `storage.rs` and `ai.rs`**
  Test:
  1. `storage::read_json_or_default` returns default when file is missing or invalid JSON.
  2. `ai::build_provider_request` validates empty API key (returns `Err`) and constructs proper URL/headers/body for `openai`, `gemini`, `anthropic`, and `custom`.
  3. `ai::extract_sse_delta` parses OpenAI, Gemini, and Anthropic SSE lines into text deltas.

- [ ] **Step 2: Run `cargo test` to verify tests fail**
  Run: `cargo test --manifest-path src-tauri/Cargo.toml`
  Expected: FAIL (modules/functions not defined).

- [ ] **Step 3: Implement `src-tauri/src/storage.rs`, `src-tauri/src/ai.rs`, and wire into `src-tauri/src/lib.rs`**
  - `storage.rs`: Persist JSON files in `app.path().app_data_dir()` (`profiles.json`, `settings.json`, `chats/<id>.json`).
  - `ai.rs`: Stream SSE chunks back to frontend via `tauri::ipc::Channel<AiStreamEvent>` (`Chunk(String)`, `Done`, `Error(String)`).

- [ ] **Step 4: Run `cargo test` to verify all Rust tests pass**
  Run: `cargo test --manifest-path src-tauri/Cargo.toml`
  Expected: PASS.

---

### Task 4: Frontend UI — Sidebar, Tử Vi 12-Palace Grid & Bát Tự 4-Pillar Board

**Files:**
- Create: `src/index.css`
- Create: `src/lib/tauriApi.ts`
- Create: `src/components/Sidebar.tsx`
- Create: `src/components/ProfileModal.tsx`
- Create: `src/components/ZiweiBoard.tsx`
- Create: `src/components/BaziBoard.tsx`

**Interfaces:**
- Consumes: `calculateBazi`, `calculateZiwei`, `Profile`, `BaziChart`, `ZiweiChart` from Task 2; storage commands via `src/lib/tauriApi.ts` (with `localStorage` fallback when running outside Tauri).
- Produces: Reusable Vietnamese UI components for profile management and chart visualization.

- [ ] **Step 1: Create `src/index.css` and `src/lib/tauriApi.ts`**
  Configure Tailwind v4 styling with clean modern East-Asian palette (warm paper/ink/jade/gold accents) and typed Tauri `invoke` wrappers with `localStorage` fallback.

- [ ] **Step 2: Implement `Sidebar.tsx` and `ProfileModal.tsx`**
  Profile list with search, create/edit/delete, lunar/solar toggle, local birth time input, gender selection.

- [ ] **Step 3: Implement `ZiweiBoard.tsx` and `BaziBoard.tsx`**
  - `ZiweiBoard.tsx`: Traditional 4x4 grid (12 outer palaces in standard Địa Chi positions + center Thiên Bàn), highlighting Mệnh/Thân, Tứ Hóa badges, and target year selector for Lưu Niên / Đại Hạn.
  - `BaziBoard.tsx`: 4-pillar table (Năm, Tháng, Ngày, Giờ) showing Thiên Can, Địa Chi, Thập Thần, Tàng Can, Nạp Âm, Trường Sinh, Ngũ Hành bar summary, and Đại Vận timeline.

- [ ] **Step 4: Verify TypeScript and Vite build**
  Run: `pnpm typecheck && pnpm build` (or `npx tsc --noEmit && pnpm build`)
  Expected: Exit code 0, zero TypeScript errors.

---

### Task 5: AI Chat Panel, Settings Modal & Full Integration + Final Build

**Files:**
- Create: `src/components/ChatPanel.tsx`
- Create: `src/components/SettingsModal.tsx`
- Modify: `src/App.tsx`
- Modify: `src/main.tsx`

**Interfaces:**
- Consumes: `buildChartContext`, `sendAiChat` from `src/lib/tauriApi.ts`, and components from Task 4.

- [ ] **Step 1: Implement `SettingsModal.tsx`**
  Provider selector (`OpenAI`, `Google Gemini`, `Anthropic Claude`, `Custom OpenAI-compatible`), Base URL field, Model field with sensible defaults, API Key password input, custom System Prompt, Save button.

- [ ] **Step 2: Implement `ChatPanel.tsx`**
  Quick-prompt chips ("Tổng quan mệnh cục", "Sự nghiệp & Tài lộc", "Tình duyên & Gia đạo", "Vận hạn năm nay", "Đối chiếu Bát Tự & Tử Vi"), streaming Markdown message list, clear history button, and error banner if API key is missing/invalid.

- [ ] **Step 3: Wire `src/App.tsx`**
  3-column desktop layout (`Sidebar` | `ZiweiBoard` / `BaziBoard` tabs | `ChatPanel`) + top bar with active profile info & Settings button.

- [ ] **Step 4: Full Verification & Release Build**
  Run: `pnpm test && npx tsc --noEmit && pnpm build && cargo test --manifest-path src-tauri/Cargo.toml && pnpm tauri build`
  Expected: All unit tests pass and Tauri produces the Windows installer/executable in `src-tauri/target/release/`.
