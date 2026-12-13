import { astro } from "iztro";
import { getMutagensByHeavenlyStem } from "iztro/lib/utils";
import { LunarUtil } from "lunar-javascript";
import type {
  BirthInput,
  ElementName,
  ZiweiFlyingMutagen,
  ZiweiChart,
  ZiweiHoroscopeInfo,
  ZiweiPalace,
  ZiweiStar,
} from "../types/chart";
import {
  BRANCH_ELEMENT,
  BRANCH_VI,
  NA_YIN_VI,
  BRIGHTNESS_VI,
  MUTAGEN_VI,
  STEM_VI,
  translateLifeStage,
  translatePalace,
  translateStar,
} from "./translations";

const FIVE_ELEMENTS_CLASS_VI: Record<string, string> = {
  水二局: "Thủy Nhị Cục",
  木三局: "Mộc Tam Cục",
  金四局: "Kim Tứ Cục",
  土五局: "Thổ Ngũ Cục",
  火六局: "Hỏa Lục Cục",
};

const CUC_ELEMENT: Record<string, ElementName> = {
  水二局: "Thủy",
  木三局: "Mộc",
  金四局: "Kim",
  土五局: "Thổ",
  火六局: "Hỏa",
};
const NAYIN_ELEMENT: Record<string, ElementName> = { 金: "Kim", 木: "Mộc", 水: "Thủy", 火: "Hỏa", 土: "Thổ" };
const MUTAGEN_ORDER: ZiweiFlyingMutagen["mutagen"][] = ["Lộc", "Quyền", "Khoa", "Kỵ"];

const TIME_LABELS: Array<{ name: string; range: string }> = [
  { name: "Tý (Sớm)", range: "00:00–00:59" },
  { name: "Sửu", range: "01:00–02:59" },
  { name: "Dần", range: "03:00–04:59" },
  { name: "Mão", range: "05:00–06:59" },
  { name: "Thìn", range: "07:00–08:59" },
  { name: "Tỵ", range: "09:00–10:59" },
  { name: "Ngọ", range: "11:00–12:59" },
  { name: "Mùi", range: "13:00–14:59" },
  { name: "Thân", range: "15:00–16:59" },
  { name: "Dậu", range: "17:00–18:59" },
  { name: "Tuất", range: "19:00–20:59" },
  { name: "Hợi", range: "21:00–22:59" },
  { name: "Tý (Muộn)", range: "23:00–23:59" },
];

export function hourToTimeIndex(hour: number): number {
  if (hour === 23) return 12;
  if (hour === 0) return 0;
  return Math.floor((hour + 1) / 2);
}

function mapStar(
  star: { name: string; brightness?: string; mutagen?: string },
  type: "major" | "minor" | "adjective"
): ZiweiStar {
  return {
    name: translateStar(star.name),
    type,
    brightness: star.brightness ? BRIGHTNESS_VI[star.brightness] ?? star.brightness : undefined,
    mutagen: star.mutagen ? MUTAGEN_VI[star.mutagen] : undefined,
  };
}

function formatLunarDateVi(
  rawLunar: { lunarYear: number; lunarMonth: number; lunarDay: number; isLeap: boolean },
  chineseDate: string
): string {
  const yearGz = chineseDate.slice(0, 2);
  const s = STEM_VI[yearGz[0]] ?? yearGz[0];
  const b = BRANCH_VI[yearGz[1]] ?? yearGz[1];
  const leapStr = rawLunar.isLeap ? " (nhuận)" : "";
  return `Ngày ${rawLunar.lunarDay} tháng ${rawLunar.lunarMonth}${leapStr} năm ${s} ${b} (${rawLunar.lunarYear})`;
}

const STEMS_ORDER = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"] as const;
const BRANCHES_ORDER = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"] as const;
const THAI_TUE_RING = [
  "Thái Tuế",
  "Thiếu Dương",
  "Tang Môn",
  "Thiếu Âm",
  "Quan Phù",
  "Tử Phù",
  "Tuế Phá",
  "Long Đức",
  "Bạch Hổ",
  "Phúc Đức",
  "Điếu Khách",
  "Trực Phù",
] as const;

const TRIET_BY_STEM: Record<string, [string, string]> = {
  Giáp: ["Thân", "Dậu"],
  Kỷ: ["Thân", "Dậu"],
  Ất: ["Ngọ", "Mùi"],
  Canh: ["Ngọ", "Mùi"],
  Bính: ["Thìn", "Tỵ"],
  Tân: ["Thìn", "Tỵ"],
  Đinh: ["Dần", "Mão"],
  Nhâm: ["Dần", "Mão"],
  Mậu: ["Tý", "Sửu"],
  Quý: ["Tý", "Sửu"],
};

function computeTuanBranches(yearStemVi: string, yearBranchVi: string): [string, string] {
  const s = STEMS_ORDER.indexOf(yearStemVi as (typeof STEMS_ORDER)[number]);
  const b = BRANCHES_ORDER.indexOf(yearBranchVi as (typeof BRANCHES_ORDER)[number]);
  if (s < 0 || b < 0) return ["Tuất", "Hợi"];
  const b1 = BRANCHES_ORDER[(b - s - 2 + 24) % 12];
  const b2 = BRANCHES_ORDER[(b - s - 1 + 24) % 12];
  return [b1, b2];
}

function computeThaiTueStar(yearBranchVi: string, palaceBranchVi: string): string {
  const yb = BRANCHES_ORDER.indexOf(yearBranchVi as (typeof BRANCHES_ORDER)[number]);
  const pb = BRANCHES_ORDER.indexOf(palaceBranchVi as (typeof BRANCHES_ORDER)[number]);
  if (yb < 0 || pb < 0) return "";
  return THAI_TUE_RING[(pb - yb + 12) % 12];
}

export function calculateZiwei(input: BirthInput, targetYear?: number): ZiweiChart {
  astro.config({
    yearDivide: "normal",
    horoscopeDivide: "normal",
  });

  const dateStr = `${input.year}-${input.month}-${input.day}`;
  const timeIndex = hourToTimeIndex(input.hour);
  const genderStr = input.gender === "male" ? "男" : "女";

  const astrolabe = input.isLunar
    ? astro.byLunar(dateStr, timeIndex, genderStr, input.isLeapMonth, true, "zh-CN")
    : astro.bySolar(dateStr, timeIndex, genderStr, true, "zh-CN");

  const yearGz = astrolabe.chineseDate.slice(0, 2);
  const yearStemVi = STEM_VI[yearGz[0]] ?? yearGz[0];
  const yearBranchVi = BRANCH_VI[yearGz[1]] ?? yearGz[1];
  const tuanBranches = computeTuanBranches(yearStemVi, yearBranchVi);
  const trietBranches: [string, string] = TRIET_BY_STEM[yearStemVi] ?? ["Thân", "Dậu"];

  const palaces: ZiweiPalace[] = astrolabe.palaces.map((p) => {
    const branchVi = BRANCH_VI[p.earthlyBranch] ?? p.earthlyBranch;
    return {
      index: p.index,
      name: translatePalace(p.name),
      isBodyPalace: p.isBodyPalace,
      heavenlyStem: STEM_VI[p.heavenlyStem] ?? p.heavenlyStem,
      earthlyBranch: branchVi,
      majorStars: p.majorStars.map((s) => mapStar(s, "major")),
      minorStars: p.minorStars.map((s) => mapStar(s, "minor")),
      adjectiveStars: p.adjectiveStars
        .map((s) => mapStar(s, "adjective"))
        .filter((s) => !["Tuần Không", "Triệt Không", "Triệt Lộ"].includes(s.name)),
      decadalRange: p.decadal.range,
      ages: p.ages,
      changsheng12: translateLifeStage(p.changsheng12),
      hasTuan: tuanBranches.includes(branchVi),
      hasTriet: trietBranches.includes(branchVi),
      thaiTueStar: computeThaiTueStar(yearBranchVi, branchVi),
      element: BRANCH_ELEMENT[p.earthlyBranch] ?? "Thổ",
      phiHoa: [] as ZiweiFlyingMutagen[],
    };
  });

  const starHome = new Map<string, string>();
  for (const p of palaces) {
    for (const s of [...p.majorStars, ...p.minorStars]) starHome.set(s.name, p.name);
  }
  astrolabe.palaces.forEach((raw, i) => {
    const stars = getMutagensByHeavenlyStem(raw.heavenlyStem) as string[];
    palaces[i].phiHoa = stars.map((zh, k) => {
      const star = translateStar(zh);
      const toPalace = starHome.get(star) ?? "";
      return { mutagen: MUTAGEN_ORDER[k], star, toPalace, isSelf: toPalace === palaces[i].name };
    });
  });

  const naYinZh = (LunarUtil.NAYIN as Record<string, string>)[yearGz] ?? "";

  const bodyPalace = palaces.find((p) => p.isBodyPalace);
  const soulPalace = palaces.find((p) => p.name === "Mệnh");

  let horoscopeInfo: ZiweiHoroscopeInfo | undefined;
  const yearToCheck = targetYear ?? new Date().getFullYear();
  try {
    const h = astrolabe.horoscope(new Date(yearToCheck, 5, 15));
    const yearlyPalace = palaces[h.yearly.index];
    const decadalPalace = palaces[h.decadal.index];
    horoscopeInfo = {
      yearlyYear: yearToCheck,
      yearlyAge: h.age.nominalAge,
      yearlyHeavenlyStem: STEM_VI[h.yearly.heavenlyStem] ?? h.yearly.heavenlyStem,
      yearlyEarthlyBranch: BRANCH_VI[h.yearly.earthlyBranch] ?? h.yearly.earthlyBranch,
      yearlyPalaceName: yearlyPalace ? yearlyPalace.name : "",
      decadalName: translatePalace(h.decadal.name),
      decadalPalaceName: decadalPalace ? decadalPalace.name : "",
    };
  } catch {
    horoscopeInfo = undefined;
  }

  const timeMeta = TIME_LABELS[timeIndex] ?? TIME_LABELS[0];

  return {
    solarDateText: astrolabe.solarDate,
    lunarDateText: formatLunarDateVi(astrolabe.rawDates.lunarDate, astrolabe.chineseDate),
    timeName: timeMeta.name,
    timeRange: timeMeta.range,
    fiveElementsClass:
      FIVE_ELEMENTS_CLASS_VI[astrolabe.fiveElementsClass] ?? astrolabe.fiveElementsClass,
    cucElement: CUC_ELEMENT[astrolabe.fiveElementsClass] ?? "Thổ",
    yearGanZhi: `${yearStemVi} ${yearBranchVi}`,
    menhNaYin: NA_YIN_VI[naYinZh] ?? naYinZh,
    menhElement: NAYIN_ELEMENT[naYinZh.slice(-1)] ?? "Thổ",
    soulStar: translateStar(astrolabe.soul),
    bodyStar: translateStar(astrolabe.body),
    soulPalaceName: soulPalace?.name ?? "Mệnh",
    bodyPalaceName: bodyPalace?.name ?? "",
    tuanBranches,
    trietBranches,
    palaces,
    horoscope: horoscopeInfo,
  };
}
