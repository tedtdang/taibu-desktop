import { beforeAll, describe, expect, it, vi } from "vitest";
import { evaluateAiOutput, normalizeVietnamese, type AiEvalCode } from "../../engine/aiOutputEval";
import { lintAiOutput } from "../../engine/outputLinter";
import { EVAL_CASES, EVAL_FROZEN_NOW } from "../cases";
import { computeEvalChart, type EvalChart } from "../snapshot";
import golden017 from "../fixtures/case-017.golden.md?raw";
import golden048 from "../fixtures/case-048.golden.md?raw";
import live001 from "../fixtures/case-001.live-nemotron.md?raw";

const charts: Record<string, EvalChart> = {};

beforeAll(() => {
  vi.useFakeTimers({ now: EVAL_FROZEN_NOW, toFake: ["Date"] });
  for (const id of ["case-001", "case-002", "case-003", "case-005", "case-017", "case-048"]) {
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
    ["Hán tự lạ đã có trong từ điển", "case-017", "dám nghĩ dám làm", "dám nghĩ dám làm, lòng孝", ["CJK"]],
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

  it("Vượng/Nhược: chỉ bắt nhận định trạng thái, không bắt bản thân/cơ thể hay thay đổi theo vận", () => {
    expect(codes("Bản thân yếu đuối, cơ thân nhược sức. Nhật chủ mạnh lên khi gặp vận Hỏa.", "case-048")).toEqual([]);
    expect(
      codes("Thổ Hỏa tràn lan trong 4 trụ làm khắc chế và hao tổn Nhật chủ mạnh. Do đó Nhật chủ Nhược rõ rệt.", "case-048")
    ).toEqual([]);
    expect(codes("Học tập tốt, nhưng thân yếu, hay ốm.", "case-017")).toEqual([]);
    expect(codes("Thân cường, ý chí mạnh.", "case-048")).toEqual(["STRENGTH_CONTRADICTION"]);
    expect(codes("Bát Tự cho thấy Nhật chủ mạnh.", "case-048")).toEqual(["STRENGTH_CONTRADICTION"]);
  });

  it("does not flag correct Ten Gods, Can Chi named Thân, or Thân cư the right palace", () => {
    expect(codes("Bính Hỏa (Thiên Ấn) và Quý Thủy (Chính Tài) đều thấu.", "case-001")).toEqual([]);
    expect(codes("Đại vận Canh Thân tại cung Huynh Đệ.", "case-001")).toEqual([]);
    expect(codes("Thân cư Tài Bạch, Mệnh tại Dậu.", "case-001")).toEqual([]);
  });

  describe("real nemotron lines from the 2026-12-12 live run", () => {
    const tptc = (text: string, id: string) =>
      evaluateAiOutput(text, charts[id]).findings.filter((f) => f.code === "TPTC_VIOLATION");

    it.each([
      [
        "case-001",
        "Tử Vi = tên môn, không phải sao",
        "- Hai hệ thống đồng thuận: Nhật Chủ/Thổ cần Hỏa (Ấn/Thực Thần) để điều hòa – Tử Vi Mệnh có Thái Dương (Hỏa) + Thiên Lương (Hóa Khoa/Ấn) chiếu Mệnh",
      ],
      [
        "case-001",
        "'sự nghiệp' là từ thường",
        "| Hỏa Tinh, Kình Dương | Quan Lộc (Sửu) – Triệt, Đại hạn 83–92 (và chiếu Mệnh) | Sự nghiệp gay gắt, áp lực lớn",
      ],
      [
        "case-003",
        "phủ định 'Không có … chiếu'",
        "Không có chính tinh Tử Vi, Liêm Trinh, Thiên Phủ, Tham Lang, Cự Môn, Thiên Cơ, Phá Quân, Vũ Khúc, Thiên Đồng, Thất Sát chiếu hội Mệnh",
      ],
      [
        "case-005",
        "'phúc đức' là từ thường",
        "- Tử Vi – Thất Sát tại Phúc Đức (Tỵ – Đối chiếu Tài Bạch) → Phúc đức sâu, biết biến khó thành dễ",
      ],
    ])("%s không báo sai: %s", (id, _why, line) => {
      expect(tptc(line, id)).toEqual([]);
    });

    it("case-002: xác định đúng cung đích Điền Trạch khi câu bị động", () => {
      const found = tptc(
        "Tử Vi xác nhận Điền Trạch (Ngọ) Cự Môn Hóa Quyền – chính là cửa tài chính động, được Tam hợp từ Mệnh (Thiên Phủ) và Tật Ách (Thái Dương) chiếu trợ",
        "case-002"
      );
      expect(found).toHaveLength(1);
      expect(found[0].message).toMatch(/^Nói cung Mệnh, Thiên Phủ \(ở Mệnh\) chiếu\/hội về Điền Trạch/);
    });

    it.each([
      "Tử Vi thấy Thổ Cục gặp Hỏa tinh (Thân chủ) tại Phu Thê và Thái Dương Hóa Lộc tại Huynh Đệ (Tam hợp Mệnh) là sự chiếu trợ Hỏa",
      "- Văn Khúc (Mệnh chủ) + Văn Xương (Tài Bạch) + Thiên Khôi (Phu Thê) + Tả Phụ (Phụ Mẫu) → Tứ Văn hội tụ → Người có uy tín",
    ])("case-005 vẫn bắt lỗi thật: %s", (line) => {
      expect(tptc(line, "case-005")).toHaveLength(1);
    });
  });

  it("cleanup covers the characters that leaked in the second live run", () => {
    expect(lintAiOutput("lòng孝, sinh扶 Nhật chủ, giải厄").cleanText).toBe("lòng hiếu, sinh phù Nhật chủ, giải ách");
  });

  it("third live run: Korean and unmapped characters never reach the user", () => {
    expect(lintAiOutput("Linh hoạt thích nghi; 즐 cuộc sống; từ thiện").cleanText).toBe("Linh hoạt thích nghi; cuộc sống; từ thiện");
    expect(lintAiOutput("hoặc 관계 cha con không quá thân mật.").cleanText).toBe("hoặc quan hệ cha con không quá thân mật.");
    expect(lintAiOutput("Hóa Khoa (Khí秀) chứ không phải").cleanText).toBe("Hóa Khoa (Khí tú) chứ không phải");
    expect(lintAiOutput("| a 鬼 | b |\n  - thụt lề").cleanText).toBe("| a | b |\n  - thụt lề");
  });

  it("app-side Hán-Việt cleanup removes every leaked character from the real answer", () => {
    const shown = lintAiOutput(live001).cleanText;
    const codesShown = evaluateAiOutput(shown, charts["case-001"], { expectStructure: true }).findings.map((f) => f.code);
    expect(codesShown).not.toContain("CJK");
    expect(codesShown).toContain("WRONG_TEN_GOD");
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
