/**
 * Gate 3 (live): gửi 60 ca eval tới model thật, chấm bằng evaluateAiOutput và ghi báo cáo.
 *
 *   npm run eval:ai
 *   EVAL_LIMIT=5 EVAL_MODEL=openrouter/free npm run eval:ai
 *   EVAL_BASE_URL=https://openrouter.ai/api/v1 EVAL_API_KEY=sk-... npm run eval:ai
 *
 * Biến môi trường: EVAL_BASE_URL, EVAL_API_KEY, EVAL_MODEL (danh sách dự phòng, cách nhau bởi dấu phẩy;
 * mặc định "<model app>,openrouter/free"), EVAL_CASES (case-001,case-017), EVAL_LIMIT, EVAL_DELAY_MS (4000),
 * EVAL_RETRIES (2 lần/model), EVAL_REASONING (none = effort none [mặc định], off = enabled:false, omit = không gửi, hoặc low|medium|high), EVAL_MAX_API_FAILS (3 ca lỗi API liên tiếp thì dừng), EVAL_MIN_PASS (0.9), EVAL_PROMPT.
 * Gemini: EVAL_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai (tự gửi reasoning_effort; "none" → "minimal").
 * EVAL_MAX_TOKENS (mặc định 4096, Gemini 8192).
 * EVAL_FROM=case-025: bỏ qua các ca trước (chạy tiếp sau khi bị dừng). EVAL_TIMEOUT_MS (mặc định 300000).
 * EVAL_PALACE="Quan Lộc": dùng prompt luận cung 4 bước thay cho prompt tổng quan.
 * EVAL_RESCORE=eval-reports/<thư mục cũ>: chấm lại output đã lưu bằng bộ chấm mới, không gọi model.
 * Kết quả: eval-reports/<thời điểm>/report.md, report.json và output thô từng ca.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import knowledgeMd from "../../public/knowledge.md?raw";
import { evaluateAiOutput, type AiOutputEvalResult } from "../../src/engine/aiOutputEval";
import { buildChartContext } from "../../src/engine/contextBuilder";
import { lintAiOutput } from "../../src/engine/outputLinter";
import { buildPalaceAnalysisPrompt } from "../../src/engine/palacePrompt";
import { buildSystemPrompt } from "../../src/engine/promptBuilder";
import { formatSelectedRules, selectRules, type KnowledgeBundle } from "../../src/engine/ruleMatcher";
import { EVAL_CASES, EVAL_FROZEN_NOW } from "../../src/eval/cases";
import { computeEvalChart, type EvalChart } from "../../src/eval/snapshot";
import { DEFAULT_SETTINGS } from "../../src/lib/tauriApi";

const env = process.env;
const baseUrl = (env.EVAL_BASE_URL ?? DEFAULT_SETTINGS.baseUrl).replace(/\/+$/, "");
const apiKey = env.EVAL_API_KEY ?? "";
const models = (env.EVAL_MODEL ?? `${DEFAULT_SETTINGS.model},openrouter/free`)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const retries = Math.max(1, Number(env.EVAL_RETRIES ?? 2));
const reasoningMode = env.EVAL_REASONING ?? "none";
const isGemini = baseUrl.includes("generativelanguage.googleapis.com");
const maxTokens = Number(env.EVAL_MAX_TOKENS ?? (isGemini ? 8192 : 4096));
const reasoningOverride = new Map<string, string>();
const reasoningFor = (model: string): Record<string, unknown> => {
  const override = reasoningOverride.get(model);
  if (!override) return reasoningFields;
  return isGemini ? { reasoning_effort: override } : { reasoning: { effort: override } };
};
const reasoningFields: Record<string, unknown> =
  reasoningMode === "omit"
    ? {}
    : isGemini
      ? { reasoning_effort: reasoningMode === "none" || reasoningMode === "off" ? "minimal" : reasoningMode }
      : { reasoning: reasoningMode === "off" ? { enabled: false } : { effort: reasoningMode } };
const maxApiFails = Math.max(1, Number(env.EVAL_MAX_API_FAILS ?? 3));
const delayMs = Number(env.EVAL_DELAY_MS ?? 4000);
const minPass = Number(env.EVAL_MIN_PASS ?? 0.9);
const userPrompt = env.EVAL_PROMPT ?? "Luận giải tổng quan lá số này theo đúng cấu trúc 4 phần.";
const wanted = env.EVAL_CASES?.split(",").map((s) => s.trim()).filter(Boolean);
const from = env.EVAL_FROM;
const timeoutMs = Number(env.EVAL_TIMEOUT_MS ?? 300_000);
const cases = EVAL_CASES.filter((c) => !wanted || wanted.includes(c.id))
  .filter((c) => !env.EVAL_RESCORE || existsSync(join(env.EVAL_RESCORE, "outputs", `${c.id}.md`)))
  .filter((c) => !from || c.id >= from)
  .slice(0, Number(env.EVAL_LIMIT ?? EVAL_CASES.length));

const rescoreDir = env.EVAL_RESCORE;
const palace = env.EVAL_PALACE;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

class RetryableError extends Error {}
class FatalError extends Error {}

async function callModel(model: string, systemPrompt: string, userContent: string): Promise<{ content: string; model: string }> {
  for (let attempt = 1; ; attempt++) {
    let resp: Response;
    try {
      resp = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
        body: JSON.stringify({
          model,
          stream: false,
          temperature: 0.3,
          max_tokens: maxTokens,
          ...reasoningFor(model),
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userContent },
          ],
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      throw new RetryableError(`${model}: ${err instanceof Error ? err.message : String(err)}`);
    }
    if (resp.ok) {
      const data = (await resp.json()) as {
        model?: string;
        error?: { message?: string };
        usage?: { completion_tokens?: number; completion_tokens_details?: { reasoning_tokens?: number } };
        choices?: Array<{ finish_reason?: string; error?: { message?: string }; message?: { content?: string; reasoning?: string } }>;
      };
      const choice = data.choices?.[0];
      const content = choice?.message?.content?.trim();
      if (content) return { content, model: data.model ?? model };
      const detail = [
        `${model}: phản hồi rỗng`,
        `model thực=${data.model ?? "?"}`,
        `finish_reason=${choice?.finish_reason ?? "?"}`,
        `token trả lời=${data.usage?.completion_tokens ?? "?"}`,
        `token suy luận=${data.usage?.completion_tokens_details?.reasoning_tokens ?? (choice?.message?.reasoning ? `~${choice.message.reasoning.length} ký tự` : "0")}`,
        choice?.error?.message ?? data.error?.message ?? "",
      ]
        .filter(Boolean)
        .join(", ");
      if (attempt >= retries) throw new RetryableError(detail);
      console.log(`  … ${detail}; thử lại`);
      await sleep(5_000);
      continue;
    }
    const detail = `${model}: HTTP ${resp.status} ${(await resp.text()).slice(0, 200)}`;
    if (resp.status === 400 && /thinking level|reasoning_effort|reasoning effort/i.test(detail) && !reasoningOverride.has(model)) {
      reasoningOverride.set(model, "low");
      console.log(`  … ${model} không nhận mức suy luận hiện tại → thử lại với "low"`);
      continue;
    }
    if ([401, 403].includes(resp.status) || /api key|authorization header|PERMISSION_DENIED|UNAUTHENTICATED/i.test(detail)) {
      throw new FatalError(`Lỗi xác thực — kiểm tra EVAL_API_KEY. ${detail}`);
    }
    if (resp.status !== 429 && resp.status < 500) throw new RetryableError(detail);
    if (attempt >= retries) throw new RetryableError(detail);
    await sleep(Number(resp.headers.get("retry-after")) * 1000 || 10_000 * attempt);
  }
}

let activeModel = 0;

async function complete(systemPrompt: string, userContent: string): Promise<{ content: string; model: string }> {
  let lastError: unknown;
  for (let i = activeModel; i < models.length; i++) {
    try {
      const result = await callModel(models[i], systemPrompt, userContent);
      if (i !== activeModel) console.log(`→ chuyển sang model dự phòng ${models[i]}`);
      activeModel = i;
      return result;
    } catch (err) {
      lastError = err;
      if (!(err instanceof RetryableError)) throw err;
    }
  }
  throw lastError;
}

function readSaved(id: string): string {
  const file = join(rescoreDir!, "outputs", `${id}.md`);
  if (!existsSync(file)) throw new Error(`Không có output đã lưu: ${file}`);
  return readFileSync(file, "utf8");
}

interface CaseReport {
  id: string;
  label: string;
  model?: string;
  rawCjk?: number;
  removedChars?: string[];
  error?: string;
  result?: AiOutputEvalResult;
}

it(`live AI eval: ${cases.length} ca, ${rescoreDir ? `chấm lại ${rescoreDir}` : `model ${models.join(" → ")}`}`, async () => {
  if (!rescoreDir && !apiKey && !baseUrl.includes("workers.dev")) {
    throw new Error(`EVAL_API_KEY đang rỗng nhưng EVAL_BASE_URL=${baseUrl} cần khóa. Đặt khóa ở một lệnh riêng rồi chạy lại.`);
  }
  if (!rescoreDir) console.log(`Endpoint: ${baseUrl} | khóa: ${apiKey ? `${apiKey.slice(0, 4)}…(${apiKey.length} ký tự)` : "không có"}`);
  vi.useFakeTimers({ now: EVAL_FROZEN_NOW, toFake: ["Date"] });
  const charts = new Map<string, EvalChart>(cases.map((c) => [c.id, computeEvalChart(c)]));
  vi.useRealTimers();

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = join("eval-reports", stamp);
  mkdirSync(join(outDir, "outputs"), { recursive: true });

  const reports: CaseReport[] = [];
  let consecutiveApiFails = 0;
  let aborted = false;
  for (const [i, c] of cases.entries()) {
    const chart = charts.get(c.id)!;
    const profile = { id: c.id, name: c.label, birth: c.input, createdAt: EVAL_FROZEN_NOW.toISOString() };
    const evalKnowledgeMode = process.env.EVAL_KNOWLEDGE === "structured" ? "structured" : "legacy";
    const selectedRulesText =
      evalKnowledgeMode === "structured"
        ? formatSelectedRules(
            selectRules(
              JSON.parse(readFileSync(join(process.cwd(), "public/knowledge.bundle.json"), "utf8")) as KnowledgeBundle,
              { bazi: chart.bazi, ziwei: chart.ziwei, facts: chart.facts }
            )
          )
        : undefined;
    const systemPrompt = buildSystemPrompt({
      systemPrompt: DEFAULT_SETTINGS.systemPrompt,
      dynamicKnowledge: knowledgeMd,
      chartContext: buildChartContext(profile, chart.bazi, chart.ziwei),
      knowledgeMode: evalKnowledgeMode,
      selectedRulesText,
    });
    try {
      const { content, model } = rescoreDir
        ? { content: readSaved(c.id), model: `chấm lại: ${rescoreDir}` }
        : await complete(systemPrompt, palace ? buildPalaceAnalysisPrompt(chart.ziwei, chart.facts, palace) : userPrompt);
      writeFileSync(join(outDir, "outputs", `${c.id}.md`), `${content}\n`);
      const rawCjk = content.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/gu)?.length ?? 0;
      const { cleanText: shown, removedChars } = lintAiOutput(content);
      writeFileSync(join(outDir, "outputs", `${c.id}.shown.md`), `${shown}\n`);
      const result = evaluateAiOutput(shown, chart, palace ? { expectSteps: true } : { expectStructure: true });
      reports.push({ id: c.id, label: c.label, model, rawCjk, removedChars, result });
      consecutiveApiFails = 0;
      console.log(`${result.passed ? "✓" : "✗"} ${c.id} [${model}] lỗi=${result.errors} cảnh báo=${result.warnings} chữ Hán thô=${rawCjk}`);
    } catch (err) {
      if (err instanceof FatalError) throw err;
      reports.push({ id: c.id, label: c.label, error: err instanceof Error ? err.message : String(err) });
      console.log(`! ${c.id} ${reports.at(-1)!.error}`);
      if (++consecutiveApiFails >= maxApiFails) {
        aborted = true;
        console.log(`\nDừng sớm: ${maxApiFails} ca liên tiếp lỗi API (model đang bị giới hạn?). Thử lại sau hoặc đổi EVAL_MODEL.`);
        const resumeAt = reports.slice(-maxApiFails)[0]?.id;
        if (resumeAt) console.log(`Chạy tiếp từ chỗ dừng: đặt EVAL_FROM=${resumeAt}`);
        break;
      }
    }
    if (!rescoreDir && i < cases.length - 1) await sleep(delayMs);
  }

  const scored = reports.filter((r) => r.result);
  const passed = scored.filter((r) => r.result!.passed).length;
  const passRate = scored.length ? passed / scored.length : 0;
  const byCode = new Map<string, number>();
  for (const r of scored) for (const f of r.result!.findings) byCode.set(f.code, (byCode.get(f.code) ?? 0) + 1);

  const md = [
    `# Báo cáo eval AI — ${stamp}`,
    "",
    `- Model: \`${models.join(" → ")}\` qua \`${baseUrl}\`; đã dùng: ${[...new Set(scored.map((r) => r.model))].map((m) => `\`${m}\``).join(", ") || "-"}`,
    ...(aborted ? [`- ⚠️ Dừng sớm sau ${maxApiFails} ca lỗi API liên tiếp (${reports.length}/${cases.length} ca đã chạy)`] : []),
    `- Đạt: **${passed}/${scored.length}** (${Math.round(passRate * 100)}%), ngưỡng ${Math.round(minPass * 100)}%`,
    `- Lỗi gọi API: ${reports.length - scored.length}`,
    `- Chữ Hán trong output thô (trước khi app tự chuyển Hán-Việt): ${scored.reduce((n, r) => n + (r.rawCjk ?? 0), 0)} ký tự ở ${scored.filter((r) => (r.rawCjk ?? 0) > 0).length}/${scored.length} ca`,
    "- Điểm chấm trên văn bản người dùng thấy (sau `lintAiOutput`).",
    `- Ký tự bị lược bỏ vì chưa có trong từ điển Hán-Việt: ${
      [...new Set(scored.flatMap((r) => r.removedChars ?? []))].join(" ") || "không có"
    }`,
    "",
    "| Mã | Số lần |",
    "|---|---|",
    ...[...byCode].sort((a, b) => b[1] - a[1]).map(([code, n]) => `| ${code} | ${n} |`),
    "",
    "## Chi tiết",
    ...reports.flatMap((r) => [
      `### ${r.id} — ${r.label} ${r.error ? "⚠️" : r.result!.passed ? "✅" : "❌"}${r.model ? ` (\`${r.model}\`)` : ""}${r.rawCjk ? ` · chữ Hán thô: ${r.rawCjk}` : ""}`,
      ...(r.removedChars?.length ? [`- [info] Lược bỏ: ${r.removedChars.join(" ")}`] : []),
      ...(r.error ? [`- Lỗi gọi API: ${r.error}`] : r.result!.findings.map((f) => `- [${f.severity}] ${f.code}: ${f.message}${f.excerpt ? ` — "${f.excerpt}"` : ""}`)),
      "",
    ]),
  ].join("\n");
  writeFileSync(join(outDir, "report.md"), md);
  writeFileSync(join(outDir, "report.json"), JSON.stringify({ models, baseUrl, passRate, aborted, reports }, null, 2));
  console.log(`\nĐạt ${passed}/${scored.length}. Báo cáo: ${join(outDir, "report.md")}`);

  expect(scored.length, "Không chấm được ca nào (lỗi mạng/API?)").toBeGreaterThan(0);
  expect(passRate).toBeGreaterThanOrEqual(minPass);
}, 0);
