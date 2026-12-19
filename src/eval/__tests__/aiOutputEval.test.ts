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
  for (const id of ["case-001", "case-002", "case-003", "case-004", "case-005", "case-007", "case-008", "case-013", "case-017", "case-018", "case-020", "case-022", "case-023", "case-041", "case-048", "case-049", "case-052", "case-053", "case-056", "case-060"]) {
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

  it("cleanup covers characters removed in the 60-case baseline", () => {
    expect(lintAiOutput("cần 조심, 跌倒 khi 争取 cơ hội, kiện 訴訟").cleanText).toBe("cần cẩn thận, vấp ngã khi tranh thủ cơ hội, kiện tố tụng");
    expect(lintAiOutput("重来 重 来 去 快 機 坐 顾 承 亨 住 续 型 行 达 当 令 甘 坡 书 援 美 双 执").removedChars).toEqual([]);
  });

  it("app-side Hán-Việt cleanup removes every leaked character from the real answer", () => {
    const shown = lintAiOutput(live001).cleanText;
    const codesShown = evaluateAiOutput(shown, charts["case-001"], { expectStructure: true }).findings.map((f) => f.code);
    expect(codesShown).not.toContain("CJK");
    expect(codesShown).toContain("WRONG_TEN_GOD");
  });

  describe("baseline 60 ca (2026-12-13): Phi Hóa không bị bắt nhầm là TPTC", () => {
    const run = (text: string, id: string) => evaluateAiOutput(text, charts[id]).findings.map((f) => f.code);

    it.each([
      "- Đại hạn 25–34 (Phu Thê – Ất Dậu): Kình Dương tọa thủ, Thái Âm Hóa Kỵ từ Phu Thê chiếu Mệnh [F.ZW.PHI_HOA], Đại hạn tại Phu Thê, Lưu niên 2026 Bính Ngọ tại Tật Ách [F.ZW.HOROSCOPE] → Giai đoạn quan trọng",
      "| Tử Vi: Thái Âm Hóa Kỵ từ Phu Thê chiếu Mệnh | Phu Thê Can Ất → Thái Âm Hóa Kỵ chiếu Mệnh [F.ZW.PHI_HOA] → Hôn nhân, cảm xúc dễ khổ đau",
      "| Tử Vi: Lưu niên 2026 Bính Ngọ tại Tật Ách, Đại hạn tại Phu Thê | Bính Ngọ (Hỏa/Thổ) vào Tật Ách (Ngọ – Hỏa) – Hỏa khắc Kim (Bản mệnh), Tự Hóa Kỵ của Vũ Khúc [F.ZW.PHI_HOA] chiếu Điền Trạch",
      "- Rủi ro: Kình Dương tại Phu Thê, Thái Âm Hóa Kỵ chiếu Mệnh, Triệt/Tuần active, Lưu niên 2026 Bính Ngọ tại Tật Ách → Cãi vã",
    ])("case-004 (Phu Thê Can Ất hóa Kỵ Thái Âm → Mệnh là đúng): %s", (line) => {
      expect(run(line, "case-004")).toEqual([]);
    });

    it("Gemini case-001: 'Tam phương tứ chính của Mệnh' quyết định cung đích", () => {
      const line =
        "* Giao Thoa Hóa Lộc - Hóa Khoa: Tam phương tứ chính của Mệnh (Mệnh Dậu - Tài Tỵ - Quan Sửu - Di Mão) [F.ZW.TPTC.Dậu] hội tụ các qúy tinh như Tả Phụ, Thiên Khôi (ở Thiên Di) [F.ZW.TPTC.Mão], Thiên Việt và Thái Âm Hóa Khoa hội chiếu Tài Bạch";
      expect(run(line, "case-001")).toEqual([]);
      expect(run("Tam phương tứ chính của Mệnh hội tụ Tử Vi (ở Điền Trạch)", "case-001")).toEqual(["TPTC_VIOLATION"]);
    });

    it("Gemini case-002: 'tam hợp có … [F.ZW.TPTC.Tuất]' kiểm theo đúng cung Tuất", () => {
      const line =
        "Trên lá số Tử Vi, cung Tật Ách tại Tuất có Thái Dương (Bất) [F.ZW.TPTC.Tuất] chiếu về Phụ Mẫu (Thái Âm Hãm) và tam hợp có Cự Môn [Quyền] [F.ZW.TPTC.Tuất], cần chú ý thêm về thị lực";
      expect(run(line, "case-002")).toEqual([]);
      expect(run("Tật Ách và tam hợp có Thiên Phủ [F.ZW.TPTC.Tuất]", "case-002")).toEqual(["TPTC_VIOLATION"]);
    });

    it("case-053: 'đối cung là Nô Bộc (Ngọ) có Hỏa Tinh, Thiên Cơ Hóa Khoa [F.ZW.TPTC.Ngọ]' không báo sai", () => {
      const line =
        "Cung Huynh Đệ có Cự Môn Hóa Kỵ ngộ Tuần tại Tý [F.ZW.TPTC.Tý]; đối cung là Nô Bộc (Ngọ) có Hỏa Tinh, Thiên Cơ Hóa Khoa [F.ZW.TPTC.Ngọ].";
      expect(run(line, "case-053")).toEqual([]);
    });

    it("subClaimRe vẫn bắt lỗi khi không nêu tên cung owner trong đoạn đối cung", () => {
      expect(run("đối cung có Hỏa Tinh [F.ZW.TPTC.Ngọ]", "case-053")).toEqual(["TPTC_VIOLATION"]);
    });

    it("case-060: 'khiến Nhật chủ bị hao tán mạnh' không báo sai STRENGTH_CONTRADICTION", () => {
      expect(
        run("Mộc khí đương lệnh khiến Nhật chủ bị hao tán mạnh.", "case-060")
      ).toEqual([]);
      expect(
        run("Nhật chủ Tân Kim, sinh tháng Mão, Hỏa rất vượng.", "case-060")
      ).toEqual([]);
    });

    it("vẫn bắt STRENGTH_CONTRADICTION khi nói Nhật chủ vượng trái với Nhược", () => {
      expect(run("Nhật chủ vượng nên cần tiết chế.", "case-060")).toEqual([
        "STRENGTH_CONTRADICTION",
      ]);
      expect(run("Nhật chủ rất mạnh nên cần tiết chế.", "case-060")).toEqual([
        "STRENGTH_CONTRADICTION",
      ]);
      expect(run("Nhật chủ Tân Kim rất vượng.", "case-060")).toEqual([
        "STRENGTH_CONTRADICTION",
      ]);
    });

    it("tiêu đề 'Thân Vượng / Nhược' có khoảng trắng trước '/' không báo sai STRENGTH_CONTRADICTION", () => {
      expect(
        run("* Thân Vượng / Nhược: Thân Nhược [F.BZ.STRENGTH].", "case-060")
      ).toEqual([]);
      expect(run("Thân Vượng, dụng Thổ", "case-060")).toEqual([
        "STRENGTH_CONTRADICTION",
      ]);
    });

    it("case-041: cắt cụm 'và tam hợp với <cung>' sau claim để không báo sai TPTC_VIOLATION", () => {
      expect(
        run(
          "Thêm vào đó, theo phi hóa can cung, Mệnh (Qúy) Phi Hóa Kỵ nhập Tham Lang tại Phúc Đức [F.ZW.PHI_HOA] (chiếu về Tài Bạch và tam hợp với Phu Thê), dễ khiến đương số có những lo nghĩ",
          "case-041"
        )
      ).toEqual([]);
      expect(
        run("Thiên Việt chiếu về Tài Bạch và Phu Thê [F.ZW.TPTC.Mùi]", "case-041")
      ).toEqual(["TPTC_VIOLATION"]);
      expect(
        run(
          "Liêm Trinh, Phá Quân chiếu về Tài Bạch, tam hợp với Mệnh [F.ZW.TPTC.Mùi]",
          "case-041"
        )
      ).toEqual(["TPTC_VIOLATION"]);
    });

    it("case-041: vẫn bắt TPTC_VIOLATION khi chiếu về Tài Bạch và Phu Thê", () => {
      expect(
        run("Thiên Việt chiếu về Tài Bạch và Phu Thê [F.ZW.TPTC.Mùi]", "case-041")
      ).toEqual(["TPTC_VIOLATION"]);
    });

    it("case-041: vẫn bắt TPTC_VIOLATION khi sao ở Phu Thê chiếu về Tài Bạch dù có 'tam hợp với Mệnh'", () => {
      expect(
        run(
          "Liêm Trinh, Phá Quân chiếu về Tài Bạch, tam hợp với Mệnh [F.ZW.TPTC.Mùi]",
          "case-041"
        )
      ).toEqual(["TPTC_VIOLATION"]);
    });

    it("case-049: 'chiếu/giáp' không báo sai TPTC_VIOLATION", () => {
      expect(
        run(
          "- Mệnh Thiên Tướng hãm ngộ Lộc Tồn, Linh Tinh [F.ZW.TPTC.Mão]: Bản tính bên ngoài đôn hậu, trọng nghĩa khí, biết tính toán tài chính nhưng nội tâm nhiều trăn trở, lo toan, dễ bị áp lực tinh thần chi phối (ảnh hưởng của Linh Tinh và Kình Dương - Đà La chiếu/giáp).",
          "case-049"
        )
      ).toEqual([]);
    });

    it("case-052: subClaimRe không nuốt sang 'đối cung có ...' cùng câu", () => {
      expect(
        run(
          "- Mệnh tại Sửu có **Linh Tinh** tọa thủ, tam hợp có **Đà La** tại Quan Lộc, đối cung có **Kình Dương** tại Thiên Di [F.ZW.TPTC.Sửu]. Sự giáp hội của các sát tinh này nhắc nhở đương số tính cách đôi khi trầm mặc.",
          "case-052"
        )
      ).toEqual([]);
    });

    it("case-052: Phi Hóa có [F.ZW.PHI_HOA] và 'chiếu/nhập' không báo sai TPTC_VIOLATION", () => {
      expect(
        run(
          "- Cung Phu Thê tại Hợi có Liêm Trinh (Hãm), Tham Lang (Hãm) [F.ZW.TPTC.Hợi], lại chịu phi hóa từ Mệnh (Can Quý khiến Tham Lang Hóa Kỵ chiếu/nhập Phu Thê [F.ZW.PHI_HOA])",
          "case-052"
        )
      ).toEqual([]);
    });

    it("case-052: Phi Hóa có [F.ZW.PHI_HOA] và 'chiếu vào' không báo sai TPTC_VIOLATION", () => {
      expect(
        run(
          "Cung Phu Thê tại Hợi có Tham Lang (Hãm) [F.ZW.TPTC.Hợi], lại bị Phi Hóa Kỵ từ cung Mệnh chiếu vào (Can Quý làm Tham Lang Hóa Kỵ [F.ZW.PHI_HOA])",
          "case-052"
        )
      ).toEqual([]);
    });

    it("case-049: vẫn bắt TPTC_VIOLATION khi nói Kình Dương (ở Phụ Mẫu) chiếu về Mệnh", () => {
      expect(
        run("Kình Dương chiếu về Mệnh [F.ZW.TPTC.Mão]", "case-049")
      ).toEqual(["TPTC_VIOLATION"]);
    });

    it("case-052: vẫn bắt TPTC_VIOLATION khi nói tam hợp có Kình Dương tại Thiên Di", () => {
      expect(
        run(
          "Mệnh tại Sửu có Linh Tinh, tam hợp có Kình Dương tại Thiên Di [F.ZW.TPTC.Sửu]",
          "case-052"
        )
      ).toEqual(["TPTC_VIOLATION"]);
    });

    it("case-052: vẫn bắt TPTC_VIOLATION khi nói Tham Lang (ở Phu Thê) chiếu về Mệnh", () => {
      expect(
        run("Tham Lang chiếu về Mệnh [F.ZW.TPTC.Sửu]", "case-052")
      ).toEqual(["TPTC_VIOLATION"]);
    });

    it("case-052: vẫn bắt TPTC_VIOLATION khi có [F.ZW.PHI_HOA] kèm Tham Lang (ở Phu Thê) chiếu về Mệnh", () => {
      expect(
        run(
          "Phi Hóa Kỵ từ Mệnh chiếu vào Phu Thê [F.ZW.PHI_HOA], đồng thời Tham Lang chiếu về Mệnh [F.ZW.TPTC.Sửu]",
          "case-052"
        )
      ).toEqual(["TPTC_VIOLATION"]);
    });

    it("subClaimRe vẫn bắt lỗi khi nêu cung owner nhưng sao không nằm ở owner", () => {
      expect(
        run(
          "Cung Huynh Đệ có Cự Môn [F.ZW.TPTC.Tý]; đối cung là Nô Bộc (Ngọ) có Thiên Phủ [F.ZW.TPTC.Ngọ].",
          "case-053"
        )
      ).toEqual(["TPTC_VIOLATION"]);
    });

    it("case-060: findTarget ưu tiên cung theo [F.ZW.TPTC.<Chi>] duy nhất trong câu", () => {
      expect(
        run(
          "- Cung Quan Lộc (Tuất) đồng thời là cung Thân (hậu vận) có **Liêm Trinh Hóa Kỵ** đồng cung với Thiên Phủ, chịu thêm Kình Dương từ Mệnh hợp chiếu và Đà La từ Phu Thê xung chiếu sang [F.ZW.TPTC.Tuất].",
          "case-060"
        )
      ).toEqual([]);
      expect(
        run(
          "Cung Quan Lộc (Tuất) chịu Thiên Cơ từ Huynh Đệ xung chiếu sang [F.ZW.TPTC.Tuất].",
          "case-060"
        )
      ).toEqual(["TPTC_VIOLATION"]);
    });

    it("case-056: câu có thêm Fact ID khác loại ([F.ZW.PHI_HOA]) không dùng fallback [F.ZW.TPTC.<Chi>]", () => {
      expect(
        run(
          "- **Cung Nô Bộc và Huynh Đệ:** Huynh Đệ có Văn Xương Hóa Kỵ tự hóa [F.ZW.TPTC.Mão], Nô Bộc có Kỵ từ Thiên Di chiếu về [F.ZW.PHI_HOA], cần cẩn trọng trong các mối quan hệ bạn bè, làm ăn chung, giấy tờ hợp đồng dễ phát sinh thị phi, khẩu thiệt.",
          "case-056"
        )
      ).toEqual([]);
    });

    it("Gemini case-008: 'từ Quan Lộc (Thái Dương Hóa Quyền …)' là Tứ Hóa gốc, không phải Phi Hóa", () => {
      expect(run("chịu đối xung từ Quan Lộc (Thái Dương Hóa Quyền, Thiên Lương, Lộc Tồn) [F.ZW.TPTC.Mão]", "case-008")).toEqual([]);
      expect(run("Phi Hóa: Quan Lộc (Can Đinh) Thái Dương Hóa Quyền → Phúc Đức", "case-008")).toEqual(["WRONG_PHI_HOA"]);
    });

    it("case-018: tên Mệnh chủ/Thân chủ không phải sao chiếu", () => {
      expect(run("- Cục: Thổ Ngũ Cục (Mệnh chủ Vũ Khúc, Thân chủ Thiên Lương) – Cục trung hòa, cần sao cát hội tụ mới phát huy", "case-018")).toEqual([]);
    });

    it("case-013: bắt Phi Hóa sai (Can Canh hóa Kỵ Thiên Đồng, không phải Tham Lang)", () => {
      const f = evaluateAiOutput("| Phi Hóa Kỵ chiếu Mệnh từ nhiều cung | - Phụ Mẫu (Canh): Tham Lang Hóa Kỵ → Phụ Mẫu [F.ZW.PHI_HOA]", charts["case-013"]).findings;
      expect(f.map((x) => x.code)).toEqual(["WRONG_PHI_HOA"]);
      expect(f[0].message).toBe("Can Canh của cung Phụ Mẫu hóa Kỵ vào Thiên Đồng (→ Phu Thê), không phải Tham Lang.");
    });

    it("Phi Hóa sai cung đích hoặc sai Can cung", () => {
      expect(run("Phu Thê (Ất): Thái Âm Hóa Kỵ → Quan Lộc [F.ZW.PHI_HOA]", "case-004")).toEqual(["WRONG_PHI_HOA"]);
      expect(run("Phu Thê (Can Giáp): Thái Âm Hóa Kỵ → Mệnh", "case-004")).toEqual(["WRONG_PHI_HOA"]);
      expect(run("Phu Thê (Ất): Thái Âm Hóa Kỵ → Mệnh", "case-004")).toEqual([]);
    });

    it.each([
      ["case-007", "Thái Dương Quyền chiếu Quan Lộc (Mão) hỗ trợ sự nghiệp [F.ZW.TPTC.Thân][F.ZW.PHI_HOA]", "TPTC_VIOLATION"],
      ["case-022", "Thái Dương Hóa Lộc chiếu sang Mệnh (Tam hợp) [F.ZW.TPTC.Mão], [F.ZW.TPTC.Dần]", "TPTC_VIOLATION"],
      ["case-020", "Bính Hỏa (Tỷ Kiên) trợ thân", "WRONG_TEN_GOD"],
    ])("%s vẫn bắt lỗi thật", (id, line, code) => {
      expect(run(line, id)).toContain(code);
    });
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
