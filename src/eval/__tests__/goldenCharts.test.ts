import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { EVAL_CASES, EVAL_FROZEN_NOW, type EvalCase } from "../cases";
import { computeEvalChart, snapshotEvalChart, type EvalChart } from "../snapshot";

const CJK = /[぀-ヿ㐀-䶿一-鿿가-힯豈-﫿]/;
const BRANCHES = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];
const MAJOR_STARS = [
  "Tử Vi", "Thiên Cơ", "Thái Dương", "Vũ Khúc", "Thiên Đồng", "Liêm Trinh", "Thiên Phủ",
  "Thái Âm", "Tham Lang", "Cự Môn", "Thiên Tướng", "Thiên Lương", "Thất Sát", "Phá Quân",
];
const TEN_GODS = [
  "Tỷ Kiên", "Kiếp Tài", "Thực Thần", "Thương Quan", "Thiên Tài",
  "Chính Tài", "Thất Sát", "Chính Quan", "Thiên Ấn", "Chính Ấn",
];

const STEMS = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];

function expectedTenGod(dayMaster: string, stem: string): string {
  const dm = STEMS.indexOf(dayMaster);
  const st = STEMS.indexOf(stem);
  const rel = (Math.floor(st / 2) - Math.floor(dm / 2) + 5) % 5;
  const samePolarity = dm % 2 === st % 2;
  const pairs = [
    ["Tỷ Kiên", "Kiếp Tài"],
    ["Thực Thần", "Thương Quan"],
    ["Thiên Tài", "Chính Tài"],
    ["Thất Sát", "Chính Quan"],
    ["Thiên Ấn", "Chính Ấn"],
  ];
  return pairs[rel][samePolarity ? 0 : 1];
}

const charts = new Map<string, EvalChart>();
const byId = (id: string) => {
  const chart = charts.get(id);
  if (!chart) throw new Error(`Thiếu lá số ${id}`);
  return chart;
};

beforeAll(() => {
  vi.useFakeTimers({ now: EVAL_FROZEN_NOW, toFake: ["Date"] });
  for (const evalCase of EVAL_CASES) charts.set(evalCase.id, computeEvalChart(evalCase));
});
afterAll(() => vi.useRealTimers());

describe("Gate 2 — 60 golden charts", () => {
  it("has 60 unique cases", () => {
    expect(EVAL_CASES).toHaveLength(60);
    expect(new Set(EVAL_CASES.map((c) => c.id)).size).toBe(60);
  });

  describe.each(EVAL_CASES.map((c) => [c.id, c] as [string, EvalCase]))("%s", (id, evalCase) => {
    it("matches golden snapshot", async () => {
      const snap = snapshotEvalChart(evalCase, byId(id));
      await expect(`${JSON.stringify(snap, null, 2)}\n`).toMatchFileSnapshot(`../goldens/${id}.json`);
    });

    it("satisfies chart invariants", () => {
      const { bazi, ziwei, facts } = byId(id);
      const snapText = JSON.stringify(snapshotEvalChart(evalCase, byId(id)));
      expect(snapText, "không được lộ chữ Hán/Nhật/Hàn").not.toMatch(CJK);

      expect(Object.values(bazi.elementCounts).reduce((a, b) => a + b, 0)).toBe(8);
      expect(bazi.dayun.length).toBeGreaterThan(0);
      const dm = bazi.dayMaster;
      bazi.pillars.forEach((p, i) => {
        if (i !== 2) expect(p.stemTenGod, `Thập Thần trụ ${p.label}`).toBe(expectedTenGod(dm, p.stem));
        p.hiddenStems.forEach((h) => expect(h.tenGod, `Tàng Can ${h.stem}`).toBe(expectedTenGod(dm, h.stem)));
      });
      bazi.dayun.forEach((d, i) => {
        expect(TEN_GODS).toContain(d.stemTenGod);
        expect(d.stemTenGod, `Thập Thần Đại Vận ${d.stemBranch}`).toBe(expectedTenGod(dm, d.stemBranch.split(" ")[0]));
        if (i > 0) expect(d.startYear).toBe(bazi.dayun[i - 1].startYear + 10);
      });
      expect(ziwei.timeName.startsWith(bazi.pillars[3].branch)).toBe(true);

      for (const t of facts.bazi.tenGods) expect(t.tenGod, `F.BZ.TEN_GODS ${t.stem}`).toBe(expectedTenGod(dm, t.stem));
      expect(facts.ziwei.bodyPalaceName).toBe(ziwei.palaces.find((p) => p.isBodyPalace)?.name);

      const palaces = ziwei.palaces;
      expect(palaces).toHaveLength(12);
      expect(new Set(palaces.map((p) => p.earthlyBranch)).size).toBe(12);
      expect(new Set(palaces.map((p) => p.name)).size).toBe(12);
      expect(palaces.filter((p) => p.name === "Mệnh")).toHaveLength(1);
      expect(palaces.filter((p) => p.isBodyPalace)).toHaveLength(1);
      expect(new Set(palaces.map((p) => p.thaiTueStar)).size).toBe(12);

      const majors = palaces.flatMap((p) => p.majorStars.map((s) => s.name)).sort();
      expect(majors).toEqual([...MAJOR_STARS].sort());
      const mutagens = palaces
        .flatMap((p) => [...p.majorStars, ...p.minorStars])
        .map((s) => s.mutagen)
        .filter(Boolean)
        .sort();
      expect(mutagens, "Tứ Hóa gốc mỗi hóa đúng 1 lần").toEqual(["Khoa", "Kỵ", "Lộc", "Quyền"]);

      for (const pair of [ziwei.tuanBranches, ziwei.trietBranches]) {
        const [a, b] = pair.map((x) => BRANCHES.indexOf(x));
        expect(a).toBeGreaterThanOrEqual(0);
        expect((a + 1) % 12, "Tuần/Triệt phải là 2 cung liền kề").toBe(b);
      }
      expect(palaces.filter((p) => p.hasTuan).map((p) => p.earthlyBranch).sort()).toEqual(
        [...ziwei.tuanBranches].sort()
      );
      expect(palaces.filter((p) => p.hasTriet).map((p) => p.earthlyBranch).sort()).toEqual(
        [...ziwei.trietBranches].sort()
      );

      expect(facts.ziwei.tptcByPalace).toHaveLength(12);
      for (const t of facts.ziwei.tptcByPalace) {
        const idx = BRANCHES.indexOf(t.earthlyBranch);
        expect(t.tamHop.map((p) => p.earthlyBranch).sort()).toEqual(
          [BRANCHES[(idx + 4) % 12], BRANCHES[(idx + 8) % 12]].sort()
        );
        expect(t.xungChieu?.earthlyBranch).toBe(BRANCHES[(idx + 6) % 12]);
      }

      const BRANCH_EL: Record<string, string> = {
        Tý: "Thủy", Sửu: "Thổ", Dần: "Mộc", Mão: "Mộc", Thìn: "Thổ", Tỵ: "Hỏa",
        Ngọ: "Hỏa", Mùi: "Thổ", Thân: "Kim", Dậu: "Kim", Tuất: "Thổ", Hợi: "Thủy",
      };
      const yearStem = ziwei.yearGanZhi.split(" ")[0];
      const danStem = { Giáp: "Bính", Kỷ: "Bính", Ất: "Mậu", Canh: "Mậu", Bính: "Canh", Tân: "Canh", Đinh: "Nhâm", Nhâm: "Nhâm", Mậu: "Giáp", Quý: "Giáp" }[yearStem];
      expect(palaces.find((p) => p.earthlyBranch === "Dần")?.heavenlyStem, "Ngũ Hổ Độn: Can cung Dần").toBe(danStem);
      expect(ziwei.lunarDateText).toContain(`năm ${ziwei.yearGanZhi}`);
      const baziDayMonth = bazi.lunarDateText.replace(/\s+năm\s+.*$/, "");
      const ziweiDayMonth = ziwei.lunarDateText.replace(/\s+năm\s+.*$/, "");
      expect(baziDayMonth, "Ngày/tháng âm Bát Tự phải khớp Tử Vi").toBe(ziweiDayMonth);
      expect(ziwei.menhNaYin.endsWith(ziwei.menhElement)).toBe(true);
      if (bazi.pillars[0].stemBranch === ziwei.yearGanZhi) expect(ziwei.menhNaYin).toBe(bazi.pillars[0].naYin);
      expect(ziwei.fiveElementsClass.startsWith(ziwei.cucElement)).toBe(true);

      const natal = palaces
        .flatMap((p) => [...p.majorStars, ...p.minorStars].filter((s) => s.mutagen).map((s) => `${s.mutagen}:${s.name}`))
        .sort();
      for (const p of palaces) {
        expect(p.element, `Ngũ hành cung ${p.earthlyBranch}`).toBe(BRANCH_EL[p.earthlyBranch]);
        expect(p.phiHoa.map((f) => f.mutagen)).toEqual(["Lộc", "Quyền", "Khoa", "Kỵ"]);
        for (const f of p.phiHoa) {
          const home = palaces.find((q) => q.name === f.toPalace);
          expect(home, `Phi Hóa ${f.star} phải rơi vào một cung`).toBeDefined();
          expect([...home!.majorStars, ...home!.minorStars].map((s) => s.name)).toContain(f.star);
          expect(f.isSelf).toBe(f.toPalace === p.name);
        }
        if (p.heavenlyStem === yearStem) {
          expect(p.phiHoa.map((f) => `${f.mutagen}:${f.star}`).sort(), "Phi Hóa Can năm = Tứ Hóa gốc").toEqual(natal);
        }
      }

      expect(ziwei.horoscope?.yearlyYear).toBe(2026);
      expect(`${bazi.yearlyYear} ${bazi.yearlyGanZhi}`).toBe("2026 Bính Ngọ");
    });
  });
});

describe("Gate 2 — independent anchors & cross-case consistency", () => {
  const pillars = (id: string) => byId(id).bazi.pillars.map((p) => p.stemBranch);

  it("1987-11-18 23:30 → Đinh Mão – Tân Hợi – Nhâm Thân – Canh Tý (ADR-002)", () => {
    expect(pillars("case-017")).toEqual(["Đinh Mão", "Tân Hợi", "Nhâm Thân", "Canh Tý"]);
  });

  it("Lập Xuân 2024 (16:27) đổi trụ năm Quý Mão → Giáp Thìn", () => {
    expect(pillars("case-001")[0]).toBe("Quý Mão");
    expect(pillars("case-002")[0]).toBe("Giáp Thìn");
  });

  it("giữa Lập Xuân và Tết: Bát Tự năm mới, Tử Vi năm cũ", () => {
    expect(pillars("case-013")[0]).toBe("Giáp Thìn");
    expect(byId("case-013").ziwei.lunarDateText).toContain("Quý Mão");
    expect(pillars("case-034")[0]).toBe("Kỷ Tỵ");
    expect(byId("case-034").ziwei.lunarDateText).toContain("Canh Ngọ");
  });

  it("Dạ Tý 23:30 và Tảo Tý 00:30 hôm sau cho cùng trụ Ngày và trụ Giờ", () => {
    expect(pillars("case-018").slice(2)).toEqual(pillars("case-024").slice(2));
    expect(byId("case-018").ziwei.lunarDateText).toBe(byId("case-024").ziwei.lunarDateText);
  });

  it("Dạ Tý đổi ngày so với 22:59 cùng ngày", () => {
    expect(pillars("case-020")[2]).not.toBe(pillars("case-026")[2]);
    expect(byId("case-026").bazi.pillars[3].branch).toBe("Hợi");
  });

  it("tháng nhuận và tháng thường cùng số cho lá số khác nhau", () => {
    expect(byId("case-027").ziwei.lunarDateText).toContain("nhuận");
    expect(byId("case-027").ziwei.solarDateText).not.toBe(byId("case-028").ziwei.solarDateText);
  });

  it.each([
    ["case-048", "case-049"],
    ["case-050", "case-051"],
    ["case-052", "case-053"],
  ])("cặp giới tính %s / %s: cùng Tứ Trụ, Đại Vận ngược chiều", (male, female) => {
    expect(pillars(male)).toEqual(pillars(female));
    const dy = (id: string) => byId(id).bazi.dayun.map((d) => d.stemBranch);
    expect(dy(male)).not.toEqual(dy(female));
    expect(dy(male)[0]).not.toBe(dy(female)[0]);
  });

  it("phủ đủ 5 Cục Tử Vi", () => {
    const cucs = new Set(EVAL_CASES.map((c) => byId(c.id).ziwei.fiveElementsClass));
    expect([...cucs].sort()).toEqual(["Hỏa Lục Cục", "Kim Tứ Cục", "Mộc Tam Cục", "Thổ Ngũ Cục", "Thủy Nhị Cục"]);
  });
});
