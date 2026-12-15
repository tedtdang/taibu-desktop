import type { BaziChart, ZiweiChart } from "../types/chart";
import type { ChartFacts } from "./chartFacts";

export interface RuleWhen {
  stars?: string[];
  palaces?: string[];
  brightness?: string[];
  mutagens?: string[];
  cuc?: string[];
  dayMasterStem?: string[];
  strength?: string[];
}

export interface KnowledgeRule {
  id: string;
  system: "tuvi" | "batu";
  status: "draft" | "reviewed";
  priority: number;
  when: RuleWhen;
  body: string;
}

export interface KnowledgeBundle {
  version: number;
  ruleCount: number;
  rules: KnowledgeRule[];
}

export interface SelectRulesOptions {
  maxChars?: number;
  includeDraft?: boolean;
}

function matchesStarConditions(when: RuleWhen, ziwei: ZiweiChart): boolean {
  const hasStarCond =
    Boolean(when.stars?.length) ||
    Boolean(when.palaces?.length) ||
    Boolean(when.brightness?.length) ||
    Boolean(when.mutagens?.length);

  if (!hasStarCond) return true;

  for (const palace of ziwei.palaces) {
    if (when.palaces?.length && !when.palaces.includes(palace.name)) {
      continue;
    }
    const allStars = [...palace.majorStars, ...palace.minorStars];
    for (const star of allStars) {
      if (when.stars?.length && !when.stars.includes(star.name)) continue;
      if (
        when.brightness?.length &&
        (!star.brightness || !when.brightness.includes(star.brightness))
      ) {
        continue;
      }
      if (
        when.mutagens?.length &&
        (!star.mutagen || !when.mutagens.includes(star.mutagen))
      ) {
        continue;
      }
      return true;
    }
  }
  return false;
}

function matchesRule(
  rule: KnowledgeRule,
  ctx: { bazi: BaziChart; ziwei: ZiweiChart; facts: ChartFacts }
): boolean {
  const { when } = rule;
  const { bazi, ziwei, facts } = ctx;

  if (when.cuc?.length) {
    const matched = when.cuc.some(
      (c) => ziwei.cucElement === c || ziwei.fiveElementsClass.startsWith(c)
    );
    if (!matched) return false;
  }

  if (when.dayMasterStem?.length) {
    const stem = bazi.dayMaster.split(" ")[0];
    if (!when.dayMasterStem.includes(stem) && !when.dayMasterStem.includes(bazi.dayMaster)) {
      return false;
    }
  }

  if (when.strength?.length && !when.strength.includes(facts.bazi.strengthLabel)) {
    return false;
  }

  return matchesStarConditions(when, ziwei);
}

/**
 * Lọc các quy tắc tri thức khớp với lá số, sắp xếp theo priority giảm dần rồi id,
 * và cắt theo tổng độ dài `maxChars` (mặc định 6000).
 */
export function selectRules(
  bundle: KnowledgeBundle,
  ctx: { bazi: BaziChart; ziwei: ZiweiChart; facts: ChartFacts },
  options?: SelectRulesOptions
): KnowledgeRule[] {
  const maxChars = options?.maxChars ?? 6000;
  const includeDraft = options?.includeDraft ?? false;

  const matched = bundle.rules
    .filter((r) => (includeDraft ? true : r.status === "reviewed"))
    .filter((r) => matchesRule(r, ctx))
    .sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));

  const selected: KnowledgeRule[] = [];
  let totalChars = 0;

  for (const rule of matched) {
    if (totalChars + rule.body.length > maxChars) continue;
    selected.push(rule);
    totalChars += rule.body.length;
  }

  return selected;
}

export function formatSelectedRules(rules: KnowledgeRule[]): string {
  return rules.map((r) => `[K.${r.id}] ${r.body}`).join("\n");
}
