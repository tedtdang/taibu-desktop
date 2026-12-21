const STEMS = [
  "giáp",
  "ất",
  "bính",
  "đinh",
  "mậu",
  "kỷ",
  "canh",
  "tân",
  "nhâm",
  "quý",
] as const;

const BRANCHES = [
  "tý",
  "sửu",
  "dần",
  "mão",
  "thìn",
  "tỵ",
  "ngọ",
  "mùi",
  "thân",
  "dậu",
  "tuất",
  "hợi",
] as const;

const STEM_ALT: Record<string, number> = {
  giáp: 0,
  ất: 1,
  bính: 2,
  đinh: 3,
  mậu: 4,
  kỷ: 5,
  canh: 6,
  tân: 7,
  nhâm: 8,
  quý: 9,
  qúy: 9,
};

const BRANCH_ALT: Record<string, number> = {
  tý: 0,
  sửu: 1,
  dần: 2,
  mão: 3,
  thìn: 4,
  tỵ: 5,
  tị: 5,
  ngọ: 6,
  mùi: 7,
  thân: 8,
  dậu: 9,
  tuất: 10,
  hợi: 11,
};

const GAN_ZHI_RE = new RegExp(
  `(?<![\\p{L}\\p{N}])(${[...STEMS, "qúy"].join("|")})\\s+(${[...BRANCHES, "tị"].join("|")})(?![\\p{L}\\p{N}])`,
  "iu"
);

function findNearestGanZhiYear(
  stemIdx: number,
  branchIdx: number,
  referenceYear: number
): number | undefined {
  if (stemIdx % 2 !== branchIdx % 2) return undefined;
  let bestYear: number | undefined;
  let bestDistance = Infinity;
  for (let delta = -10; delta <= 49; delta++) {
    const candidate = referenceYear + delta;
    const s = (((candidate - 4) % 10) + 10) % 10;
    const b = (((candidate - 4) % 12) + 12) % 12;
    if (s === stemIdx && b === branchIdx) {
      const dist = Math.abs(delta);
      if (dist < bestDistance) {
        bestDistance = dist;
        bestYear = candidate;
      }
    }
  }
  return bestYear;
}

/**
 * Resolve an explicit or relative target year mentioned in a chat prompt.
 * Returns undefined when the prompt does not specify a year.
 */
export function resolvePromptTargetYear(
  prompt: string,
  referenceYear = new Date().getFullYear()
): number | undefined {
  const text = prompt.trim();
  if (!text) return undefined;

  // 1. Explicit 4-digit year (prefer 2000-2100 or year preceded by năm/lưu niên/vận hạn)
  const explicitKeywordYear = text.match(
    /(?:năm|lưu\s+niên|vận\s+hạn|đại\s+hạn|đại\s+vận)\s+(19\d{2}|20\d{2}|2100)(?!\d)/iu
  );
  if (explicitKeywordYear) {
    return Number(explicitKeywordYear[1]);
  }

  const modernYear = text.match(/(?<!\d)(20\d{2}|2100)(?!\d)/);
  if (modernYear) {
    return Number(modernYear[1]);
  }

  // 2. Explicit Gan-Zhi year pair (e.g., "Đinh Mùi", "Bính Ngọ")
  const gzMatch = text.match(GAN_ZHI_RE);
  if (gzMatch) {
    const stemIdx = STEM_ALT[gzMatch[1].toLowerCase()];
    const branchIdx = BRANCH_ALT[gzMatch[2].toLowerCase()];
    if (stemIdx !== undefined && branchIdx !== undefined) {
      const year = findNearestGanZhiYear(stemIdx, branchIdx, referenceYear);
      if (year !== undefined) return year;
    }
  }

  // 3. Relative Vietnamese year phrases
  if (/(?<![\p{L}\p{N}])(?:năm\s+sau|năm\s+tới|sang\s+năm)(?![\p{L}\p{N}])/iu.test(text)) {
    return referenceYear + 1;
  }
  if (/(?<![\p{L}\p{N}])(?:năm\s+nay|năm\s+hiện\s+tại)(?![\p{L}\p{N}])/iu.test(text)) {
    return referenceYear;
  }
  if (/(?<![\p{L}\p{N}])(?:năm\s+ngoái|năm\s+trước)(?![\p{L}\p{N}])/iu.test(text)) {
    return referenceYear - 1;
  }

  return undefined;
}
