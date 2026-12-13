import type { BaziChart, ElementName, ZiweiChart, ZiweiPalace } from "../types/chart";
import { describeRelation } from "./elements";

const PALACE_ORDER = [
  "Mệnh",
  "Huynh Đệ",
  "Phu Thê",
  "Tử Tức",
  "Tài Bạch",
  "Tật Ách",
  "Thiên Di",
  "Nô Bộc",
  "Quan Lộc",
  "Điền Trạch",
  "Phúc Đức",
  "Phụ Mẫu",
];
import { STEMS_VI, tenGodOf } from "./tenGods";

const BRANCHES = [
  "Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ",
  "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi",
];

const GENERATES: Record<ElementName, ElementName> = {
  Mộc: "Hỏa",
  Hỏa: "Thổ",
  Thổ: "Kim",
  Kim: "Thủy",
  Thủy: "Mộc",
};

const GENERATED_BY: Record<ElementName, ElementName> = {
  Mộc: "Thủy",
  Hỏa: "Mộc",
  Thổ: "Hỏa",
  Kim: "Thổ",
  Thủy: "Kim",
};

const LIU_HE: Array<[string, string, string]> = [
  ["Tý", "Sửu", "Thổ"],
  ["Dần", "Hợi", "Mộc"],
  ["Mão", "Tuất", "Hỏa"],
  ["Thìn", "Dậu", "Kim"],
  ["Tỵ", "Thân", "Thủy"],
  ["Ngọ", "Mùi", "Hỏa/Thổ"],
];

const LIU_CHONG: Array<[string, string]> = [
  ["Tý", "Ngọ"],
  ["Sửu", "Mùi"],
  ["Dần", "Thân"],
  ["Mão", "Dậu"],
  ["Thìn", "Tuất"],
  ["Tỵ", "Hợi"],
];

const SAN_HE: Array<[string, string, string, string]> = [
  ["Thân", "Tý", "Thìn", "Thủy"],
  ["Hợi", "Mão", "Mùi", "Mộc"],
  ["Dần", "Ngọ", "Tuất", "Hỏa"],
  ["Tỵ", "Dậu", "Sửu", "Kim"],
];

export interface ChartFacts {
  version: "2.0";
  bazi: {
    strengthId: "F.BZ.STRENGTH";
    strengthLabel: "Vượng" | "Trung bình" | "Nhược";
    supportScore: number;
    drainScore: number;
    strengthReason: string;
    interactionsId: "F.BZ.INTERACTIONS";
    interactions: string[];
    tenGodsId: "F.BZ.TEN_GODS";
    tenGods: Array<{ stem: string; tenGod: string }>;
    yearlyId: "F.BZ.YEARLY";
    yearlyYear: number;
    yearlyGanZhi: string;
  };
  ziwei: {
    nguHanhId: "F.ZW.NGU_HANH";
    menhCuc: string;
    palaceElements: Array<{ palaceName: string; earthlyBranch: string; relation: string }>;
    phiHoaId: "F.ZW.PHI_HOA";
    phiHoa: Array<{ palaceName: string; heavenlyStem: string; text: string }>;
    menhThanId: "F.ZW.MENH_THAN";
    menhBranch: string;
    bodyPalaceName: string;
    bodyBranch: string;
    tptcByPalace: Array<{
      id: string;
      palaceName: string;
      earthlyBranch: string;
      self: ZiweiPalace;
      tamHop: ZiweiPalace[];
      xungChieu?: ZiweiPalace;
    }>;
  };
}

export function buildChartFacts(bazi: BaziChart, ziwei: ZiweiChart): ChartFacts {
  const orderedPalaces = [...ziwei.palaces].sort(
    (a, b) => PALACE_ORDER.indexOf(a.name) - PALACE_ORDER.indexOf(b.name)
  );
  const dmEl = bazi.dayMasterElement;
  const resourceEl = GENERATED_BY[dmEl];
  const w = bazi.weightedElementCounts;
  const total = Object.values(w).reduce((a, b) => a + b, 0) || 1;
  const supportScore = w[dmEl] + w[resourceEl];
  const drainScore = total - supportScore;
  const ratio = supportScore / total;

  let strengthLabel: "Vượng" | "Trung bình" | "Nhược" = "Trung bình";
  if (ratio >= 0.53) strengthLabel = "Vượng";
  else if (ratio <= 0.43) strengthLabel = "Nhược";

  const strengthReason = `Nhật chủ ${bazi.dayMaster} (${dmEl}), lực sinh trợ (${dmEl} + ${resourceEl}) = ${supportScore}/${total} (${Math.round(ratio * 100)}%) vs khắc/tiết/hao = ${drainScore}/${total}.`;

  const branches = bazi.pillars.map((p) => p.branch);
  const interactions: string[] = [];

  for (const [a, b, res] of LIU_HE) {
    if (branches.includes(a) && branches.includes(b)) {
      interactions.push(`Lục hợp: ${a}–${b} (${res})`);
    }
  }
  for (const [a, b] of LIU_CHONG) {
    if (branches.includes(a) && branches.includes(b)) {
      interactions.push(`Lục xung: ${a}–${b}`);
    }
  }
  for (const [a, b, c, res] of SAN_HE) {
    const matched = [a, b, c].filter((x) => branches.includes(x));
    if (matched.length === 3) {
      interactions.push(`Tam hợp: ${a}–${b}–${c} (${res})`);
    } else if (matched.length === 2) {
      interactions.push(`Bán hợp: ${matched.join("–")} (${res})`);
    }
  }
  if (branches.includes("Dần") && branches.includes("Tỵ") && branches.includes("Thân")) {
    interactions.push("Tam hình: Dần–Tỵ–Thân");
  }
  if (branches.includes("Sửu") && branches.includes("Tuất") && branches.includes("Mùi")) {
    interactions.push("Tam hình: Sửu–Tuất–Mùi");
  }
  if (branches.includes("Tý") && branches.includes("Mão")) {
    interactions.push("Hình vô lễ: Tý–Mão");
  }

  const tptcByPalace = ziwei.palaces.map((center) => {
    const idx = BRANCHES.indexOf(center.earthlyBranch);
    const b1 = BRANCHES[(idx + 4) % 12];
    const b2 = BRANCHES[(idx + 8) % 12];
    const opp = BRANCHES[(idx + 6) % 12];
    return {
      id: `F.ZW.TPTC.${center.earthlyBranch}`,
      palaceName: center.name,
      earthlyBranch: center.earthlyBranch,
      self: center,
      tamHop: ziwei.palaces.filter((p) => p.earthlyBranch === b1 || p.earthlyBranch === b2),
      xungChieu: ziwei.palaces.find((p) => p.earthlyBranch === opp),
    };
  });

  // Unused helper reference guard for future element checks
  void GENERATES;

  return {
    version: "2.0",
    bazi: {
      strengthId: "F.BZ.STRENGTH",
      strengthLabel,
      supportScore,
      drainScore,
      strengthReason,
      interactionsId: "F.BZ.INTERACTIONS",
      interactions,
      tenGodsId: "F.BZ.TEN_GODS",
      tenGods: STEMS_VI.map((stem) => ({ stem, tenGod: tenGodOf(bazi.dayMaster, stem) ?? "" })),
      yearlyId: "F.BZ.YEARLY",
      yearlyYear: bazi.yearlyYear,
      yearlyGanZhi: bazi.yearlyGanZhi,
    },
    ziwei: {
      nguHanhId: "F.ZW.NGU_HANH",
      menhCuc: describeRelation(
        `Bản mệnh ${ziwei.menhNaYin}`,
        ziwei.menhElement,
        ziwei.fiveElementsClass,
        ziwei.cucElement
      ),
      palaceElements: orderedPalaces.map((p) => ({
        palaceName: p.name,
        earthlyBranch: p.earthlyBranch,
        relation: describeRelation("Bản mệnh", ziwei.menhElement, `cung ${p.name}`, p.element),
      })),
      phiHoaId: "F.ZW.PHI_HOA",
      phiHoa: orderedPalaces.map((p) => ({
        palaceName: p.name,
        heavenlyStem: p.heavenlyStem,
        text: p.phiHoa
          .map((f) => `Hóa ${f.mutagen} ${f.star} → ${f.isSelf ? "Tự Hóa tại bản cung" : f.toPalace}`)
          .join("; "),
      })),
      menhThanId: "F.ZW.MENH_THAN",
      menhBranch: ziwei.palaces.find((p) => p.name === "Mệnh")?.earthlyBranch ?? "",
      bodyPalaceName: ziwei.bodyPalaceName,
      bodyBranch: ziwei.palaces.find((p) => p.isBodyPalace)?.earthlyBranch ?? "",
      tptcByPalace,
    },
  };
}
