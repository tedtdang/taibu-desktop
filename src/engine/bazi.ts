import { Lunar, Solar } from "lunar-javascript";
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
  translateSolarTerm,
  translateTenGod,
} from "./translations";

function getSolarAndLunar(input: BirthInput) {
  if (input.isLunar) {
    const monthArg = input.isLeapMonth ? -Math.abs(input.month) : Math.abs(input.month);
    const lunar = Lunar.fromYmdHms(
      input.year,
      monthArg,
      input.day,
      input.hour,
      input.minute,
      0
    );
    return { solar: lunar.getSolar(), lunar };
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

export function calculateBazi(input: BirthInput): BaziChart {
  const { solar, lunar } = getSolarAndLunar(input);
  const eightChar = lunar.getEightChar();
  // Keep current day pillar at 23:00-23:59 (Vietnamese standard)
  eightChar.setSect(2);

  // At 23:00-23:59 with sect=2, lunar-javascript still derives time stem from next day.
  // Re-derive Zi hour stem from current day stem via Ngũ Thử Độn (Đinh/Nhâm -> Canh Tý).
  const STEMS_ZH = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
  let timeStemZh = eightChar.getTimeGan();
  let timeTenGodZh = eightChar.getTimeShiShenGan();
  if (input.hour === 23) {
    const dayStemIdx = STEMS_ZH.indexOf(eightChar.getDayGan());
    if (dayStemIdx >= 0) {
      const ziStemIdx = ((dayStemIdx % 5) * 2) % 10;
      timeStemZh = STEMS_ZH[ziStemIdx];
      // Compute Ten God of time stem relative to Day Master
      const diff = (ziStemIdx - dayStemIdx + 10) % 10;
      const tenGodKeys = [
        "比肩", "劫财", "食神", "伤官", "偏财",
        "正财", "七杀", "正官", "偏印", "正印",
      ];
      timeTenGodZh = tenGodKeys[diff] ?? timeTenGodZh;
    }
  }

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
      stem: timeStemZh,
      branch: eightChar.getTimeZhi(),
      tenGod: timeTenGodZh,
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
      naYin: p.naYin,
      lifeStage: translateLifeStage(p.lifeStage),
    };
  }) as [BaziPillar, BaziPillar, BaziPillar, BaziPillar];

  const genderCode = input.gender === "male" ? 1 : 0;
  const yun = eightChar.getYun(genderCode);
  const startAgeText = `${yun.getStartYear()} năm ${yun.getStartMonth()} tháng ${yun.getStartDay()} ngày`;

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
      const stemVi = STEM_VI[stemRaw] ?? stemRaw;
      return {
        index: idx + 1,
        startAge: d.getStartAge(),
        startYear: d.getStartYear(),
        endYear: d.getEndYear(),
        stemBranch: translateGanZhi(gz),
        stemTenGod: stemVi,
      };
    });

  const dayMasterStem = eightChar.getDayGan();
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
    dayun,
    startAgeText,
  };
}
