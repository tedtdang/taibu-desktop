import { beforeAll, describe, expect, it, vi } from "vitest";
import { evaluateAiOutput, normalizeVietnamese, type AiEvalCode } from "../../engine/aiOutputEval";
import { EVAL_CASES, EVAL_FROZEN_NOW } from "../cases";
import { computeEvalChart, type EvalChart } from "../snapshot";
import golden017 from "../fixtures/case-017.golden.md?raw";
import golden048 from "../fixtures/case-048.golden.md?raw";
import live001 from "../fixtures/case-001.live-nemotron.md?raw";

const charts: Record<string, EvalChart> = {};

beforeAll(() => {
  vi.useFakeTimers({ now: EVAL_FROZEN_NOW, toFake: ["Date"] });
  for (const id of ["case-001", "case-017", "case-048"]) {
    charts[id] = computeEvalChart(EVAL_CASES.find((c) => c.id === id)!);
  }
  vi.useRealTimers();
});

const codes = (text: string, id = "case-017") =>
  evaluateAiOutput(text, charts[id], { expectStructure: false }).findings.map((f) => f.code);

describe("Gate 3 — AI output contract (golden outputs)", () => {
  it.each([
    ["case-017", golden017],
    ["case-048", golden048],
  ])("golden output %s passes with zero findings", (id, text) => {
    const result = evaluateAiOutput(text, charts[id], { expectStructure: true });
    expect(result.findings).toEqual([]);
    expect(result.passed).toBe(true);
    expect(result.citedFactIds.length).toBeGreaterThanOrEqual(4);
  });

  const variants: Array<[string, string, string, string, AiEvalCode[]]> = [
    ["CJK", "case-017", "Nhật chủ Nhâm (Thủy) sinh", "Nhật chủ Nhâm (壬水) sinh", ["CJK"]],
    ["LaTeX", "case-017", "để tiết khí, Hỏa", "để tiết khí $\\rightarrow$ Hỏa", ["LATEX"]],
    ["sai trụ Ngày", "case-017", "trụ Ngày Nhâm Thân", "trụ Ngày Nhâm Ngọ", ["WRONG_PILLAR"]],
    ["sai Nhật chủ", "case-048", "Nhật chủ Mậu (Thổ)", "Nhật chủ Kỷ (Thổ)", ["WRONG_DAY_MASTER"]],
    ["sai Cục (chính tả cũ)", "case-017", "Kim Tứ Cục", "Thuỷ Nhị Cục", ["WRONG_CUC"]],
    ["Vượng/Nhược ngược Facts", "case-048", "cho thấy Nhật chủ nhược", "cho thấy Nhật chủ khá vượng", ["STRENGTH_CONTRADICTION"]],
    ["thân vượng ngược Facts", "case-048", "cho thấy Nhật chủ nhược", "cho thấy thân vượng", ["STRENGTH_CONTRADICTION"]],
    ["Fact ID bịa", "case-017", "[F.BZ.YEARLY]", "[F.BZ.DUNG_THAN]", ["UNKNOWN_FACT_ID"]],
    ["Fact ID TPTC sai chính tả chi", "case-017", "[F.ZW.TPTC.Tuất]", "[F.ZW.TPTC.Tí]", ["UNKNOWN_FACT_ID"]],
    [
      "Phúc Đức chiếu Mệnh",
      "case-048",
      "Tử Vi Hóa Khoa ở Phúc Đức không chiếu Mệnh, nhưng",
      "Tử Vi Hóa Khoa ở Phúc Đức chiếu về Mệnh, nhưng",
      ["TPTC_VIOLATION"],
    ],
    [
      "sao ngoài TPTC chiếu Mệnh",
      "case-017",
      "Lộc Tồn ở Tài Bạch hợp chiếu về Mệnh",
      "Lộc Tồn và Cự Môn Hóa Kỵ hợp chiếu về Mệnh",
      ["TPTC_VIOLATION"],
    ],
    [
      "Phu Thê chiếu Mệnh (mục tiêu đứng trước)",
      "case-017",
      "Hình vô lễ Tý–Mão",
      "Mệnh được Phu Thê có Tử Vi chiếu. Hình vô lễ Tý–Mão",
      ["TPTC_VIOLATION"],
    ],
    ["sai Thập Thần", "case-048", "Hỏa (Ấn) sinh thân", "Đinh Hỏa (Thiên Ấn) sinh thân", ["WRONG_TEN_GOD"]],
    ["sai cung Thân", "case-048", "Thân cư Phu Thê", "Thân cư Phúc Đức", ["WRONG_BODY_PALACE"]],
    ["Mệnh Thân đồng cung sai", "case-048", "Thân cư Phu Thê", "Mệnh Thân đồng cung", ["WRONG_BODY_PALACE"]],
    [
      "hội tụ sao ngoài TPTC",
      "case-048",
      "Quan Lộc (Mùi) vô chính diệu",
      "Mệnh hội tụ Tử Vi, Thất Sát. Quan Lộc (Mùi) vô chính diệu",
      ["TPTC_VIOLATION"],
    ],
    ["từ tiếng Anh", "case-017", "dám nghĩ dám làm", "dám nghĩ dám làm, strong career", ["ENGLISH"]],
  ];

  it.each(variants)("bắt lỗi: %s", (_name, id, from, to, expected) => {
    const base = id === "case-017" ? golden017 : golden048;
    expect(base).toContain(from);
    expect(codes(base.replace(from, to), id)).toEqual(expected);
  });

  it("catches every contract breach in a real live answer (nemotron, case-001)", () => {
    const result = evaluateAiOutput(live001, charts["case-001"], { expectStructure: true });
    expect(result.findings.map((f) => f.code)).toEqual([
      "CJK",
      "WRONG_TEN_GOD",
      "WRONG_BODY_PALACE",
      "WRONG_BODY_PALACE",
      "TPTC_VIOLATION",
    ]);
    expect(result.findings[0].message).toBe("Có 14 ký tự chữ Hán/Nhật/Hàn.");
  });

  it("does not flag correct Ten Gods, Can Chi named Thân, or Thân cư the right palace", () => {
    expect(codes("Bính Hỏa (Thiên Ấn) và Quý Thủy (Chính Tài) đều thấu.", "case-001")).toEqual([]);
    expect(codes("Đại vận Canh Thân tại cung Huynh Đệ.", "case-001")).toEqual([]);
    expect(codes("Thân cư Tài Bạch, Mệnh tại Dậu.", "case-001")).toEqual([]);
  });

  it("errors fail the run, warnings do not", () => {
    const warnOnly = evaluateAiOutput("Lá số này <br> ổn.", charts["case-017"], { expectStructure: true });
    expect(warnOnly.passed).toBe(true);
    expect(warnOnly.findings.map((f) => f.code)).toEqual([
      "HTML",
      "NO_FACT_CITATION",
      "MISSING_SECTION",
      "MISSING_SECTION",
      "MISSING_SECTION",
      "MISSING_SECTION",
    ]);
    expect(evaluateAiOutput("Nhật chủ là Giáp.", charts["case-017"]).passed).toBe(false);
  });

  it("ignores negated and in-TPTC chiếu claims", () => {
    expect(codes("Thiên Di có Vũ Khúc xung chiếu Mệnh.")).toEqual([]);
    expect(codes("Phúc Đức không hề chiếu Mệnh.")).toEqual([]);
    expect(codes("Phụ Mẫu chẳng chiếu về Mệnh, còn Quan Lộc hội chiếu Mệnh.")).toEqual([]);
  });

  it("normalizes old-style tone marks only on open syllables", () => {
    expect(normalizeVietnamese("Thuỷ, Hoả, hoàng")).toBe("Thủy, Hỏa, hoàng");
  });
});
