import { describe, expect, it } from "vitest";
import { calculateBazi } from "../bazi";
import { buildChartFacts } from "../chartFacts";
import { buildChartContext } from "../contextBuilder";
import { lintAiOutput } from "../outputLinter";
import { buildSystemPrompt } from "../promptBuilder";
import { calculateZiwei } from "../ziwei";
import type { BirthInput, Profile } from "../../types/chart";

describe("Bát Tự & Tử Vi Engines", () => {
  it("calculateBazi returns 4 Vietnamese pillars, 8-element total, and Đại Vận list", () => {
    const input: BirthInput = {
      year: 1995,
      month: 8,
      day: 15,
      hour: 10,
      minute: 30,
      gender: "male",
      isLunar: false,
      isLeapMonth: false,
    };

    const chart = calculateBazi(input);
    expect(chart.pillars).toHaveLength(4);
    expect(chart.pillars.map((p) => p.label)).toEqual(["Năm", "Tháng", "Ngày", "Giờ"]);
    expect(chart.pillars[0].stemBranch).toBe("Ất Hợi");

    const totalElements = Object.values(chart.elementCounts).reduce((a, b) => a + b, 0);
    expect(totalElements).toBe(8);
    const totalWeighted = Object.values(chart.weightedElementCounts).reduce((a, b) => a + b, 0);
    expect(totalWeighted).toBeGreaterThan(50);
    expect(chart.dayun.length).toBeGreaterThan(0);
    expect([
      "Tỷ Kiên", "Kiếp Tài", "Thực Thần", "Thương Quan", "Thiên Tài",
      "Chính Tài", "Thất Sát", "Chính Quan", "Thiên Ấn", "Chính Ấn",
    ]).toContain(chart.dayun[0].stemTenGod);
  });

  it("uses Tiết Khí for Bát Tự and Lunar calendar for Tử Vi on 2024-02-05 (between Lập Xuân and Tết)", () => {
    const input: BirthInput = {
      year: 2024,
      month: 2,
      day: 5,
      hour: 12,
      minute: 0,
      gender: "female",
      isLunar: false,
      isLeapMonth: false,
    };

    const bazi = calculateBazi(input);
    const ziwei = calculateZiwei(input);

    // 2024-02-04 is Lập Xuân -> Bát Tự is already Giáp Thìn
    expect(bazi.pillars[0].stemBranch).toBe("Giáp Thìn");
    // 2024-02-10 is Tết Âm Lịch -> Tử Vi on 2024-02-05 is still Quý Mão
    expect(ziwei.lunarDateText).toContain("Quý Mão");
  });

  it("handles Late Zi hour (23:30 / Dạ Tý) cleanly in both engines", () => {
    const input: BirthInput = {
      year: 1998,
      month: 5,
      day: 20,
      hour: 23,
      minute: 30,
      gender: "male",
      isLunar: false,
      isLeapMonth: false,
    };

    const bazi = calculateBazi(input);
    const ziwei = calculateZiwei(input);

    expect(bazi.pillars[3].branch).toBe("Tý");
    expect(ziwei.palaces).toHaveLength(12);
  });

  it("rolls over Day Pillar at 23:00-23:59 (1987-11-18 23:30 -> Nhâm Thân / Canh Tý) to match Tử Vi", () => {
    const bazi = calculateBazi({
      year: 1987,
      month: 11,
      day: 18,
      hour: 23,
      minute: 30,
      gender: "male",
      isLunar: false,
      isLeapMonth: false,
    });

    expect(bazi.pillars.map((p) => p.stemBranch)).toEqual([
      "Đinh Mão",
      "Tân Hợi",
      "Nhâm Thân",
      "Canh Tý",
    ]);
  });

  it("handles lunar leap month (tháng nhuận) in calculateZiwei without throwing", () => {
    const input: BirthInput = {
      year: 2023,
      month: 2,
      day: 15,
      hour: 9,
      minute: 0,
      gender: "female",
      isLunar: true,
      isLeapMonth: true,
    };

    const ziwei = calculateZiwei(input, 2026);
    expect(ziwei.palaces).toHaveLength(12);
    expect(ziwei.soulPalaceName).toBeTruthy();
    expect(ziwei.horoscope?.yearlyYear).toBe(2026);
  });

  it("throws a clear Vietnamese error when a lunar leap month does not exist in that year", () => {
    expect(() =>
      calculateBazi({
        year: 1991,
        month: 5,
        day: 10,
        hour: 10,
        minute: 0,
        gender: "male",
        isLunar: true,
        isLeapMonth: true,
      })
    ).toThrow(/không có tháng nhuận/i);
  });

  it("buildChartContext formats profile, Bát Tự 4 pillars, and Tử Vi Mệnh/Thân into Vietnamese Markdown", () => {
    const profile: Profile = {
      id: "p1",
      name: "Nguyễn Văn A",
      birth: {
        year: 1995,
        month: 8,
        day: 15,
        hour: 10,
        minute: 30,
        gender: "male",
        isLunar: false,
        isLeapMonth: false,
      },
      createdAt: "2026-11-26T00:00:00Z",
    };

    const bazi = calculateBazi(profile.birth);
    const ziwei = calculateZiwei(profile.birth, 2026);
    const ctx = buildChartContext(profile, bazi, ziwei);

    expect(ctx).toContain("Nguyễn Văn A");
    expect(ctx).toContain("Ất Hợi");
    expect(ctx).toContain("Mệnh");
    expect(ctx).toContain("Thân");
    expect(ctx).toContain("Tuần:");
    expect(ctx).toContain("Triệt:");
    expect(ctx).toContain("BẢNG TAM PHƯƠNG TỨ CHÍNH 12 CUNG");
    expect(ctx).toContain("F.BZ.STRENGTH");
    expect(ctx).toContain("F.ZW.TPTC.");
    expect(ctx).toContain("[F.BZ.TEN_GODS]");
    expect(ctx).toContain("Mậu = Tỷ Kiên");
    expect(ctx).toMatch(/\[F\.ZW\.MENH_THAN\] \*\*Mệnh tại \S+; Thân cư /);
    expect(buildSystemPrompt({ systemPrompt: "S", chartContext: ctx }).trimEnd()).toMatch(/không dùng LaTeX\.$/);
  });

  it("buildChartFacts computes all 12 palaces TPTC and lintAiOutput flags CJK + cleans LaTeX", () => {
    const birth: BirthInput = {
      year: 1993,
      month: 8,
      day: 11,
      hour: 23,
      minute: 30,
      gender: "male",
      isLunar: false,
      isLeapMonth: false,
    };
    const facts = buildChartFacts(calculateBazi(birth), calculateZiwei(birth, 2026));
    expect(facts.ziwei.tptcByPalace).toHaveLength(12);
    expect(facts.bazi.strengthLabel).toMatch(/Vượng|Trung bình|Nhược/);

    const linted = lintAiOutput("Mệnh $\\rightarrow$ Tài \\textbf{tốt} 命");
    expect(linted.cleanText).toBe("Mệnh → Tài **tốt** mệnh");
    expect(linted.warnings).toEqual([
      "Đầu ra chứa LaTeX thô (đã tự động chuyển sang Unicode).",
      "Đã chuyển 1 cụm chữ Hán sang Hán-Việt.",
    ]);

    const leaked = lintAiOutput("Nhâm (壬水) sinh, Mộc (Ất)透 ra, tài庫, 鬼");
    expect(leaked.cleanText).toBe("Nhâm (Nhâm Thủy) sinh, Mộc (Ất) thấu ra, tài khố,");
    expect(leaked.removedChars).toEqual(["鬼"]);
    expect(leaked.warnings).toContain("Đã lược bỏ 1 ký tự Hán/Nhật/Hàn không chuyển được: 鬼");
  });

  it("computes Vietnamese Tuần, Triệt (2 palaces each) and Vòng Thái Tuế 12 stars", () => {
    // 1995-08-15 -> Ất Hợi (Ất: Triệt at Ngọ-Mùi; Tuần Giáp Tuất: Tuần at Thân-Dậu; Thái Tuế at Hợi)
    const ziwei = calculateZiwei({
      year: 1995,
      month: 8,
      day: 15,
      hour: 10,
      minute: 30,
      gender: "male",
      isLunar: false,
      isLeapMonth: false,
    });

    expect(ziwei.trietBranches).toEqual(["Ngọ", "Mùi"]);
    expect(ziwei.tuanBranches).toEqual(["Thân", "Dậu"]);

    const hoiPalace = ziwei.palaces.find((p) => p.earthlyBranch === "Hợi");
    expect(hoiPalace?.thaiTueStar).toBe("Thái Tuế");

    const tuanPalaces = ziwei.palaces.filter((p) => p.hasTuan);
    const trietPalaces = ziwei.palaces.filter((p) => p.hasTriet);
    expect(tuanPalaces.map((p) => p.earthlyBranch).sort()).toEqual(["Dậu", "Thân"]);
    expect(trietPalaces.map((p) => p.earthlyBranch).sort()).toEqual(["Mùi", "Ngọ"]);
  });

  it("syncs F.BZ.YEARLY with the selected target year used by F.ZW.HOROSCOPE", () => {
    const profile: Profile = {
      id: "p2",
      name: "Năm xem 2030",
      birth: { year: 1995, month: 8, day: 15, hour: 10, minute: 30, gender: "male", isLunar: false, isLeapMonth: false },
      createdAt: "2026-11-26T00:00:00Z",
    };
    const ctx = buildChartContext(profile, calculateBazi(profile.birth, 2030), calculateZiwei(profile.birth, 2030));
    expect(ctx).toContain("[F.BZ.YEARLY] **Lưu Niên năm 2030:** Canh Tuất");
    expect(ctx).toMatch(/\[F\.ZW\.HOROSCOPE\] \*\*Vận hạn năm 2030 .*Lưu niên Canh Tuất/);

    const thisYear = new Date().getFullYear();
    expect(calculateBazi(profile.birth).yearlyYear).toBe(thisYear);
  });
});
