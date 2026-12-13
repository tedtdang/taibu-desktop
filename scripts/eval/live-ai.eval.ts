/**
 * Gate 3 (live): gửi 60 ca eval tới model thật, chấm bằng evaluateAiOutput và ghi báo cáo.
 *
 *   npm run eval:ai
 *   EVAL_LIMIT=5 EVAL_MODEL=openrouter/free npm run eval:ai
 *   EVAL_BASE_URL=https://openrouter.ai/api/v1 EVAL_API_KEY=sk-... npm run eval:ai
 *
 * Biến môi trường: EVAL_BASE_URL, EVAL_API_KEY, EVAL_MODEL, EVAL_CASES (case-001,case-017),
 * EVAL_LIMIT, EVAL_DELAY_MS (mặc định 4000), EVAL_MIN_PASS (mặc định 0.9), EVAL_PROMPT.
 * Kết quả: eval-reports/<thời điểm>/report.md, report.json và output thô từng ca.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import knowledgeMd from "../../public/knowledge.md?raw";
import { evaluateAiOutput, type AiOutputEvalResult } from "../../src/engine/aiOutputEval";
import { buildChartContext } from "../../src/engine/contextBuilder";
import { buildSystemPrompt } from "../../src/engine/promptBuilder";
import { EVAL_CASES, EVAL_FROZEN_NOW } from "../../src/eval/cases";
import { computeEvalChart, type EvalChart } from "../../src/eval/snapshot";
import { DEFAULT_SETTINGS } from "../../src/lib/tauriApi";

const env = process.env;
const baseUrl = (env.EVAL_BASE_URL ?? DEFAULT_SETTINGS.baseUrl).replace(/\/+$/, "");
const apiKey = env.EVAL_API_KEY ?? "";
const model = env.EVAL_MODEL ?? DEFAULT_SETTINGS.model;
const delayMs = Number(env.EVAL_DELAY_MS ?? 4000);
const minPass = Number(env.EVAL_MIN_PASS ?? 0.9);
const userPrompt = env.EVAL_PROMPT ?? "Luận giải tổng quan lá số này theo đúng cấu trúc 4 phần.";
const wanted = env.EVAL_CASES?.split(",").map((s) => s.trim()).filter(Boolean);
const cases = EVAL_CASES.filter((c) => !wanted || wanted.includes(c.id)).slice(0, Number(env.EVAL_LIMIT ?? EVAL_CASES.length));

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function complete(systemPrompt: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
      body: JSON.stringify({
        model,
        stream: false,
        temperature: 0.3,
        max_tokens: 4096,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(180_000),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = data.choices?.[0]?.message?.content?.trim();
      if (!content) throw new Error("Phản hồi rỗng từ model.");
      return content;
    }
    const retryable = resp.status === 429 || resp.status >= 500;
    if (!retryable || attempt >= 3) throw new Error(`HTTP ${resp.status}: ${(await resp.text()).slice(0, 300)}`);
    await sleep(Number(resp.headers.get("retry-after")) * 1000 || 15_000 * attempt);
  }
}

interface CaseReport {
  id: string;
  label: string;
  error?: string;
  result?: AiOutputEvalResult;
}

it(`live AI eval: ${cases.length} ca, model ${model}`, async () => {
  vi.useFakeTimers({ now: EVAL_FROZEN_NOW, toFake: ["Date"] });
  const charts = new Map<string, EvalChart>(cases.map((c) => [c.id, computeEvalChart(c)]));
  vi.useRealTimers();

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = join("eval-reports", stamp);
  mkdirSync(join(outDir, "outputs"), { recursive: true });

  const reports: CaseReport[] = [];
  for (const [i, c] of cases.entries()) {
    const chart = charts.get(c.id)!;
    const profile = { id: c.id, name: c.label, birth: c.input, createdAt: EVAL_FROZEN_NOW.toISOString() };
    const systemPrompt = buildSystemPrompt({
      systemPrompt: DEFAULT_SETTINGS.systemPrompt,
      dynamicKnowledge: knowledgeMd,
      chartContext: buildChartContext(profile, chart.bazi, chart.ziwei),
    });
    try {
      const output = await complete(systemPrompt);
      writeFileSync(join(outDir, "outputs", `${c.id}.md`), `${output}\n`);
      const result = evaluateAiOutput(output, chart, { expectStructure: true });
      reports.push({ id: c.id, label: c.label, result });
      console.log(`${result.passed ? "✓" : "✗"} ${c.id} lỗi=${result.errors} cảnh báo=${result.warnings}`);
    } catch (err) {
      reports.push({ id: c.id, label: c.label, error: err instanceof Error ? err.message : String(err) });
      console.log(`! ${c.id} ${reports.at(-1)!.error}`);
    }
    if (i < cases.length - 1) await sleep(delayMs);
  }

  const scored = reports.filter((r) => r.result);
  const passed = scored.filter((r) => r.result!.passed).length;
  const passRate = scored.length ? passed / scored.length : 0;
  const byCode = new Map<string, number>();
  for (const r of scored) for (const f of r.result!.findings) byCode.set(f.code, (byCode.get(f.code) ?? 0) + 1);

  const md = [
    `# Báo cáo eval AI — ${stamp}`,
    "",
    `- Model: \`${model}\` qua \`${baseUrl}\``,
    `- Đạt: **${passed}/${scored.length}** (${Math.round(passRate * 100)}%), ngưỡng ${Math.round(minPass * 100)}%`,
    `- Lỗi gọi API: ${reports.length - scored.length}`,
    "",
    "| Mã | Số lần |",
    "|---|---|",
    ...[...byCode].sort((a, b) => b[1] - a[1]).map(([code, n]) => `| ${code} | ${n} |`),
    "",
    "## Chi tiết",
    ...reports.flatMap((r) => [
      `### ${r.id} — ${r.label} ${r.error ? "⚠️" : r.result!.passed ? "✅" : "❌"}`,
      ...(r.error ? [`- Lỗi gọi API: ${r.error}`] : r.result!.findings.map((f) => `- [${f.severity}] ${f.code}: ${f.message}${f.excerpt ? ` — "${f.excerpt}"` : ""}`)),
      "",
    ]),
  ].join("\n");
  writeFileSync(join(outDir, "report.md"), md);
  writeFileSync(join(outDir, "report.json"), JSON.stringify({ model, baseUrl, passRate, reports }, null, 2));
  console.log(`\nĐạt ${passed}/${scored.length}. Báo cáo: ${join(outDir, "report.md")}`);

  expect(scored.length, "Không chấm được ca nào (lỗi mạng/API?)").toBeGreaterThan(0);
  expect(passRate).toBeGreaterThanOrEqual(minPass);
}, 0);
