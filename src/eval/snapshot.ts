import { calculateBazi } from "../engine/bazi";
import { buildChartFacts, type ChartFacts } from "../engine/chartFacts";
import { calculateZiwei } from "../engine/ziwei";
import type { BaziChart, ZiweiChart, ZiweiPalace, ZiweiStar } from "../types/chart";
import { EVAL_TARGET_YEAR, type EvalCase } from "./cases";

export interface EvalChart {
  bazi: BaziChart;
  ziwei: ZiweiChart;
  facts: ChartFacts;
}

export function computeEvalChart(evalCase: EvalCase): EvalChart {
  const bazi = calculateBazi(evalCase.input, EVAL_TARGET_YEAR);
  const ziwei = calculateZiwei(evalCase.input, EVAL_TARGET_YEAR);
  return { bazi, ziwei, facts: buildChartFacts(bazi, ziwei) };
}

const star = (s: ZiweiStar) =>
  `${s.name}${s.brightness ? `(${s.brightness})` : ""}${s.mutagen ? `[${s.mutagen}]` : ""}`;

const palaceLine = (p: ZiweiPalace) =>
  [
    `${p.name}${p.isBodyPalace ? "+Thân" : ""} ${p.heavenlyStem} ${p.earthlyBranch}`,
    `ĐH ${p.decadalRange[0]}–${p.decadalRange[1]}`,
    `TS ${p.changsheng12}`,
    `TT ${p.thaiTueStar}${p.hasTuan ? " Tuần" : ""}${p.hasTriet ? " Triệt" : ""}`,
    `Chính: ${p.majorStars.map(star).join(", ") || "VCD"}`,
    `Trợ: ${p.minorStars.map(star).join(", ") || "-"}`,
    `Phụ: ${p.adjectiveStars.map(star).join(", ") || "-"}`,
  ].join(" | ");

export function snapshotEvalChart(evalCase: EvalCase, { bazi, ziwei, facts }: EvalChart) {
  return {
    id: evalCase.id,
    label: evalCase.label,
    tags: evalCase.tags,
    input: evalCase.input,
    targetYear: EVAL_TARGET_YEAR,
    bazi: {
      solar: bazi.solarDateText,
      lunar: bazi.lunarDateText,
      term: bazi.solarTermText,
      dayMaster: `${bazi.dayMaster} (${bazi.dayMasterElement})`,
      pillars: bazi.pillars.map(
        (p) =>
          `${p.label}: ${p.stemBranch} [${p.stemTenGod}] ${p.stemElement}/${p.branchElement} | Tàng: ${p.hiddenStems
            .map((h) => `${h.stem}(${h.tenGod})`)
            .join(" ")} | ${p.naYin} | ${p.lifeStage}`
      ),
      elementCounts: bazi.elementCounts,
      weightedElementCounts: bazi.weightedElementCounts,
      startAge: bazi.startAgeText,
      dayun: bazi.dayun.map((d) => `${d.startAge}t ${d.startYear}–${d.endYear} ${d.stemBranch} [${d.stemTenGod}]`),
      yearly: `${bazi.yearlyYear} ${bazi.yearlyGanZhi}`,
    },
    facts: {
      strength: `${facts.bazi.strengthLabel} ${facts.bazi.supportScore}/${facts.bazi.supportScore + facts.bazi.drainScore}`,
      interactions: facts.bazi.interactions,
      tptc: facts.ziwei.tptcByPalace.map(
        (t) =>
          `${t.id} ${t.palaceName}: ${t.tamHop.map((p) => p.name).join(" + ")} / ${t.xungChieu?.name ?? "-"}`
      ),
    },
    ziwei: {
      solar: ziwei.solarDateText,
      lunar: ziwei.lunarDateText,
      time: `${ziwei.timeName} ${ziwei.timeRange}`,
      cuc: ziwei.fiveElementsClass,
      soulStar: ziwei.soulStar,
      bodyStar: ziwei.bodyStar,
      bodyPalace: ziwei.bodyPalaceName,
      tuan: ziwei.tuanBranches,
      triet: ziwei.trietBranches,
      horoscope: ziwei.horoscope
        ? `${ziwei.horoscope.yearlyYear} (${ziwei.horoscope.yearlyAge} tuổi) Lưu niên ${ziwei.horoscope.yearlyHeavenlyStem} ${ziwei.horoscope.yearlyEarthlyBranch} tại ${ziwei.horoscope.yearlyPalaceName} | ${ziwei.horoscope.decadalName} tại ${ziwei.horoscope.decadalPalaceName}`
        : null,
      palaces: ziwei.palaces.map(palaceLine),
      nguHanh: [facts.ziwei.menhCuc, ...facts.ziwei.palaceElements.map((p) => `${p.palaceName}: ${p.relation}`)],
      phiHoa: facts.ziwei.phiHoa.map((p) => `${p.palaceName} (${p.heavenlyStem}): ${p.text}`),
    },
  };
}
