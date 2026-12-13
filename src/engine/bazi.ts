import { Lunar, LunarYear, Solar } from "lunar-javascript";
import type {
  BaziChart,
  BaziDayunItem,
  BaziPillar,
  BirthInput,
  ElementName,
} from "../types/chart";
import {
  BRANCH_ELEMENT,
  BRANCH_VI,
  STEM_ELEMENT,
  STEM_VI,
  translateGanZhi,
  translateLifeStage,
  translateNaYin,
  translateSolarTerm,
  translateTenGod,
} from "./translations";

function getSolarAndLunar(input: BirthInput) {
  if (input.isLunar) {
    if (input.isLeapMonth) {
      const leapMonth = LunarYear.fromYear(input.year).getLeapMonth();
      if (leapMonth === 0) {
        throw new Error(`Năm ${input.year} Âm lịch không có tháng nhuận.`);
      }
      if (leapMonth !== input.month) {
        throw new Error(
          `Năm ${input.year} Âm lịch chỉ nhuận tháng ${leapMonth}, không có tháng ${input.month} nhuận.`
        );
      }
    }
    const monthArg = input.isLeapMonth ? -Math.abs(input.month) : Math.abs(input.month);
    try {
      const lunar = Lunar.fromYmdHms(
        input.year,
        monthArg,
        input.day,
        input.hour,
        input.minute,
        0
      );
      return { solar: lunar.getSolar(), lunar };
    } catch {
      throw new Error(
        `Ngày Âm lịch ${input.day}/${input.month}${input.isLeapMonth ? " (nhuận)" : ""}/${input.year} không hợp lệ (tháng này có thể chỉ có 29 ngày).`
      );
    }
  }
  const solar = Solar.fromYmdHms(
    input.year,
    input.month,
    input.day,
    input.hour,
    input.minute,
    0
  );
  return { solar, lunar: solar.getLunar() };
}

export function calculateBazi(input: BirthInput, targetYear?: number): BaziChart {
  const { solar, lunar } = getSolarAndLunar(input);
  const eightChar = lunar.getEightChar();
  // Roll over day pillar at 23:00-23:59 (sect=1) to stay synchronized with Tử Vi
  eightChar.setSect(1);

  const rawPillars = [
    {
      label: "Năm" as const,
      stem: eightChar.getYearGan(),
      branch: eightChar.getYearZhi(),
      tenGod: eightChar.getYearShiShenGan(),
      hiddenStems: eightChar.getYearHideGan(),
      hiddenTenGods: eightChar.getYearShiShenZhi(),
      naYin: eightChar.getYearNaYin(),
      lifeStage: eightChar.getYearDiShi(),
    },
    {
      label: "Tháng" as const,
      stem: eightChar.getMonthGan(),
      branch: eightChar.getMonthZhi(),
      tenGod: eightChar.getMonthShiShenGan(),
      hiddenStems: eightChar.getMonthHideGan(),
      hiddenTenGods: eightChar.getMonthShiShenZhi(),
      naYin: eightChar.getMonthNaYin(),
      lifeStage: eightChar.getMonthDiShi(),
    },
    {
      label: "Ngày" as const,
      stem: eightChar.getDayGan(),
      branch: eightChar.getDayZhi(),
      tenGod: eightChar.getDayShiShenGan(),
      hiddenStems: eightChar.getDayHideGan(),
      hiddenTenGods: eightChar.getDayShiShenZhi(),
      naYin: eightChar.getDayNaYin(),
      lifeStage: eightChar.getDayDiShi(),
    },
    {
      label: "Giờ" as const,
      stem: eightChar.getTimeGan(),
      branch: eightChar.getTimeZhi(),
      tenGod: eightChar.getTimeShiShenGan(),
      hiddenStems: eightChar.getTimeHideGan(),
      hiddenTenGods: eightChar.getTimeShiShenZhi(),
      naYin: eightChar.getTimeNaYin(),
      lifeStage: eightChar.getTimeDiShi(),
    },
  ];

  const elementCounts: Record<ElementName, number> = {
    Kim: 0,
    Mộc: 0,
    Thủy: 0,
    Hỏa: 0,
    Thổ: 0,
  };

  const pillars = rawPillars.map((p): BaziPillar => {
    const stemVi = STEM_VI[p.stem] ?? p.stem;
    const branchVi = BRANCH_VI[p.branch] ?? p.branch;
    const stemElement = STEM_ELEMENT[p.stem] ?? "Thổ";
    const branchElement = BRANCH_ELEMENT[p.branch] ?? "Thổ";
    elementCounts[stemElement] += 1;
    elementCounts[branchElement] += 1;

    const hiddenStems = (p.hiddenStems as string[]).map((hs: string, idx: number) => ({
      stem: STEM_VI[hs] ?? hs,
      tenGod: translateTenGod((p.hiddenTenGods as string[])[idx] ?? ""),
      element: STEM_ELEMENT[hs] ?? "Thổ",
    }));

    return {
      label: p.label,
      stem: stemVi,
      branch: branchVi,
      stemBranch: `${stemVi} ${branchVi}`,
      stemElement,
      branchElement,
      stemTenGod: p.label === "Ngày" ? "Nhật Chủ" : translateTenGod(p.tenGod),
      hiddenStems,
      naYin: translateNaYin(p.naYin),
      lifeStage: translateLifeStage(p.lifeStage),
    };
  }) as [BaziPillar, BaziPillar, BaziPillar, BaziPillar];

  const genderCode = input.gender === "male" ? 1 : 0;
  const yun = eightChar.getYun(genderCode);
  const startAgeText = `${yun.getStartYear()} năm ${yun.getStartMonth()} tháng ${yun.getStartDay()} ngày`;

  const STEMS_ZH = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
  const TEN_GOD_KEYS = [
    "比肩", "劫财", "食神", "伤官", "偏财",
    "正财", "七杀", "正官", "偏印", "正印",
  ];
  const dayMasterStem = eightChar.getDayGan();
  const dayMasterIdx = STEMS_ZH.indexOf(dayMasterStem);

  const computeTenGodFromStem = (stemZh: string): string => {
    const idx = STEMS_ZH.indexOf(stemZh);
    if (dayMasterIdx < 0 || idx < 0) return STEM_VI[stemZh] ?? stemZh;
    const diff = (idx - dayMasterIdx + 10) % 10;
    return translateTenGod(TEN_GOD_KEYS[diff] ?? "");
  };

  interface RawDayun {
    getGanZhi(): string;
    getStartAge(): number;
    getStartYear(): number;
    getEndYear(): number;
  }
  const dayunRaw = yun.getDaYun() as RawDayun[];
  const dayun: BaziDayunItem[] = dayunRaw
    .filter((d: RawDayun) => d.getGanZhi() && d.getGanZhi().length >= 2)
    .slice(0, 9)
    .map((d: RawDayun, idx: number) => {
      const gz = d.getGanZhi();
      const stemRaw = gz[0];
      return {
        index: idx + 1,
        startAge: d.getStartAge(),
        startYear: d.getStartYear(),
        endYear: d.getEndYear(),
        stemBranch: translateGanZhi(gz),
        stemTenGod: computeTenGodFromStem(stemRaw),
      };
    });

  // Weighted Five Elements: Thiên Can = 10; Địa Chi Tháng (Nguyệt Lệnh) = 30, Chi khác = 12; Tàng Can chia tỷ lệ
  const weightedElementCounts: Record<ElementName, number> = {
    Kim: 0,
    Mộc: 0,
    Thủy: 0,
    Hỏa: 0,
    Thổ: 0,
  };
  pillars.forEach((p, idx) => {
    weightedElementCounts[p.stemElement] += 10;
    const branchWeight = idx === 1 ? 30 : 12;
    if (p.hiddenStems.length === 1) {
      weightedElementCounts[p.hiddenStems[0].element] += branchWeight;
    } else if (p.hiddenStems.length === 2) {
      weightedElementCounts[p.hiddenStems[0].element] += Math.round(branchWeight * 0.7);
      weightedElementCounts[p.hiddenStems[1].element] += Math.round(branchWeight * 0.3);
    } else if (p.hiddenStems.length >= 3) {
      weightedElementCounts[p.hiddenStems[0].element] += Math.round(branchWeight * 0.6);
      weightedElementCounts[p.hiddenStems[1].element] += Math.round(branchWeight * 0.25);
      weightedElementCounts[p.hiddenStems[2].element] += Math.round(branchWeight * 0.15);
    } else {
      weightedElementCounts[p.branchElement] += branchWeight;
    }
  });

  const yearlyYear = targetYear ?? new Date().getFullYear();
  const yearlyGanZhi = translateGanZhi(
    Solar.fromYmdHms(yearlyYear, 6, 15, 12, 0, 0).getLunar().getYearInGanZhiExact()
  );

  const prevJie = lunar.getPrevJie();
  const nextJie = lunar.getNextJie();
  const solarTermText = `Sau ${translateSolarTerm(prevJie.getName())} (${prevJie.getSolar().toYmd()}) · Trước ${translateSolarTerm(nextJie.getName())} (${nextJie.getSolar().toYmd()})`;

  const solarDateText = `${solar.getYear()}-${String(solar.getMonth()).padStart(2, "0")}-${String(solar.getDay()).padStart(2, "0")} ${String(solar.getHour()).padStart(2, "0")}:${String(solar.getMinute()).padStart(2, "0")}`;
  const lunarDateText = `Ngày ${lunar.getDay()} tháng ${Math.abs(lunar.getMonth())}${lunar.getMonth() < 0 ? " (nhuận)" : ""} năm ${translateGanZhi(lunar.getYearInGanZhiExact())}`;

  return {
    solarDateText,
    lunarDateText,
    solarTermText,
    dayMaster: STEM_VI[dayMasterStem] ?? dayMasterStem,
    dayMasterElement: STEM_ELEMENT[dayMasterStem] ?? "Thổ",
    pillars,
    elementCounts,
    weightedElementCounts,
    yearlyYear,
    yearlyGanZhi,
    dayun,
    startAgeText,
  };
}
