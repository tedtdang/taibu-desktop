import { beforeAll, describe, expect, it, vi } from "vitest";
import { evaluateAiOutput } from "../../engine/aiOutputEval";
import { PALACE_NAMES, buildPalaceAnalysisPrompt, buildPalaceDigest } from "../../engine/palacePrompt";
import { EVAL_CASES, EVAL_FROZEN_NOW } from "../cases";
import { computeEvalChart, type EvalChart } from "../snapshot";

const charts = new Map<string, EvalChart>();
beforeAll(() => {
  vi.useFakeTimers({ now: EVAL_FROZEN_NOW, toFake: ["Date"] });
  for (const c of EVAL_CASES) charts.set(c.id, computeEvalChart(c));
  vi.useRealTimers();
});

describe("Luận cung 4 bước", () => {
  it("case-048 Quan Lộc: Vô Chính Diệu mượn xung chiếu, Kỵ xung, Phi Hóa đi", () => {
    const { ziwei, facts } = charts.get("case-048")!;
    const d = buildPalaceDigest(ziwei, facts, "Quan Lộc");
    expect(d.majors).toBe("không có");
    expect(d.borrowedFrom).toBe("Phu Thê (Sửu): Vũ Khúc (Miếu), Tham Lang (Miếu)");
    expect(d.kyXung).toBe("Điền Trạch Hóa Kỵ Vũ Khúc vào Phu Thê, chính cung này Hóa Kỵ Tham Lang vào Phu Thê");
    expect(d.phiHoaOut).toContain("Hóa Lộc Phá Quân → Thiên Di");
    expect(d.tptcId).toBe("F.ZW.TPTC.Mùi");
    const prompt = buildPalaceAnalysisPrompt(ziwei, facts, "Quan Lộc");
    expect(prompt).toMatch(/### Bước 4: Tam Phương Tứ Chính/);
    expect(prompt).not.toMatch(/[㐀-鿿]/u);
  });

  it("mọi cung của 60 ca đều dựng được; Hóa nhập + Tự Hóa + Phi Hóa đi khớp nhau (48 hóa/lá số)", () => {
    for (const c of EVAL_CASES) {
      const { ziwei, facts } = charts.get(c.id)!;
      let incoming = 0;
      let self = 0;
      for (const name of PALACE_NAMES) {
        const d = buildPalaceDigest(ziwei, facts, name);
        incoming += d.phiHoaIn === "không có" ? 0 : d.phiHoaIn.split(", ").length;
        self += d.palace.phiHoa.filter((f) => f.isSelf).length;
        expect(d.borrowedFrom === undefined, `${c.id} ${name}`).toBe(d.palace.majorStars.length > 0);
      }
      expect(incoming + self, c.id).toBe(48);
    }
  });

  it("bộ chấm kiểm tra đủ 4 bước khi expectSteps", () => {
    const { ziwei, bazi, facts } = charts.get("case-048")!;
    const ok = "### Bước 1: a\n### Bước 2: b\n### Bước 3: c\n### Bước 4: d [F.ZW.TPTC.Mùi]";
    expect(evaluateAiOutput(ok, { ziwei, bazi, facts }, { expectSteps: true }).findings).toEqual([]);
    const missing = evaluateAiOutput("### Bước 1: a\n### Bước 3: c [F.ZW.PHI_HOA]", { ziwei, bazi, facts }, { expectSteps: true });
    expect(missing.findings.map((f) => f.message)).toEqual(['Thiếu mục "Bước 2".', 'Thiếu mục "Bước 4".']);
  });
});
