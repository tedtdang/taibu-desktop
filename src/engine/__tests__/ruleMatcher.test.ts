// @ts-nocheck
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildKnowledgeBundle,
  extractValidNamesFromTranslations,
  parseRuleMarkdown,
  validateRules,
} from "../../../scripts/build-knowledge.mjs";
import { EVAL_CASES } from "../../eval/cases";
import { calculateBazi } from "../bazi";
import { buildChartFacts } from "../chartFacts";
import { buildSystemPrompt } from "../promptBuilder";
import { formatSelectedRules, selectRules, type KnowledgeBundle } from "../ruleMatcher";
import { calculateZiwei } from "../ziwei";

const ROOT = process.cwd();
const committedBundle = JSON.parse(
  readFileSync(join(ROOT, "public/knowledge.bundle.json"), "utf8")
) as KnowledgeBundle;
const translationsSrc = readFileSync(join(ROOT, "src/engine/translations.ts"), "utf8");
const validNames = extractValidNamesFromTranslations(translationsSrc);

describe("knowledge bundle & validation", () => {
  it("public/knowledge.bundle.json khớp với kết quả build lại từ knowledge/rules/", () => {
    const rebuilt = buildKnowledgeBundle(ROOT);
    expect(committedBundle).toEqual(rebuilt);
    expect(rebuilt.ruleCount).toBe(46);
  });

  it("bắt lỗi id trùng, khóa when lạ, tên sao/cung sai, chữ Hán và nội dung quá dài", () => {
    const base = `---\nid: test.a\nsystem: tuvi\nstatus: draft\npriority: 10\nwhen: {}\n---\nNội dung hợp lệ.`;
    const r1 = parseRuleMarkdown(base, "a.md");
    expect(() => validateRules([r1, { ...r1, fileName: "b.md" }], validNames)).toThrow(/Trùng 'id'/);

    expect(() =>
      parseRuleMarkdown(
        `---\nid: test.bad-when\nsystem: tuvi\nstatus: draft\npriority: 10\nwhen:\n  unknownKey: [x]\n---\nOk`,
        "bad-when.md"
      )
    ).toThrow(/không được phép/);

    const badStar = parseRuleMarkdown(
      `---\nid: test.star\nsystem: tuvi\nstatus: draft\npriority: 10\nwhen:\n  stars: [Sao Không Tồn Tại]\n---\nOk`,
      "bad-star.md"
    );
    expect(() => validateRules([badStar], validNames)).toThrow(/translations\.ts/);

    const badCjk = parseRuleMarkdown(
      `---\nid: test.cjk\nsystem: tuvi\nstatus: draft\npriority: 10\nwhen: {}\n---\nCó chữ 紫微`,
      "bad-cjk.md"
    );
    expect(() => validateRules([badCjk], validNames)).toThrow(/chữ Hán/);

    const tooLong = parseRuleMarkdown(
      `---\nid: test.long\nsystem: tuvi\nstatus: draft\npriority: 10\nwhen: {}\n---\n${"a".repeat(601)}`,
      "too-long.md"
    );
    expect(() => validateRules([tooLong], validNames)).toThrow(/quá dài/);

    const withBranch = parseRuleMarkdown(
      `---\nid: zw.star.test\nsystem: tuvi\nstatus: draft\npriority: 10\nwhen: {}\n---\nĐóng tại cung Tuất thì tốt.`,
      "branch.md"
    );
    expect(() => validateRules([withBranch], validNames)).toThrow(/Địa Chi/);

    const badBrightness = parseRuleMarkdown(
      `---\nid: test.bright\nsystem: tuvi\nstatus: draft\npriority: 10\nwhen:\n  brightness: [Rực Rỡ]\n---\nOk`,
      "bright.md"
    );
    expect(() => validateRules([badBrightness], validNames)).toThrow(/BRIGHTNESS_VI/);

    const deadHam = parseRuleMarkdown(
      `---\nid: zw.star.tu-vi.dead-ham\nsystem: tuvi\nstatus: draft\npriority: 10\nwhen:\n  stars: [Tử Vi]\n  brightness: [Hãm]\n---\nOk`,
      "dead-ham.md"
    );
    expect(() => validateRules([deadHam], validNames)).toThrow(/không bao giờ Hãm/);
  });
});

describe("selectRules & promptBuilder", () => {
  const case017 = EVAL_CASES.find((c) => c.id === "case-017")!;
  const bazi = calculateBazi(case017.input, 2026);
  const ziwei = calculateZiwei(case017.input, 2026);
  const facts = buildChartFacts(bazi, ziwei);

  it("case-017: không chọn quy tắc draft khi includeDraft=false, chọn đúng Tham Lang khi includeDraft=true", () => {
    const syntheticDraft = {
      id: "test.draft.rule",
      system: "tuvi" as const,
      status: "draft" as const,
      priority: 90,
      when: { palaces: ["Mệnh"] },
      body: "Quy tắc nháp kiểm thử.",
    };
    const testBundle = { ...committedBundle, rules: [...committedBundle.rules, syntheticDraft] };

    const reviewedOnly = selectRules(testBundle, { bazi, ziwei, facts }, { includeDraft: false });
    expect(reviewedOnly.every((r) => r.status === "reviewed")).toBe(true);
    expect(reviewedOnly.some((r) => r.id === "test.draft.rule")).toBe(false);
    expect(reviewedOnly.some((r) => r.id === "zw.star.tham-lang.menh")).toBe(true);
    expect(reviewedOnly.some((r) => r.id === "zw.star.tham-lang.menh.sang")).toBe(true);
    expect(reviewedOnly.some((r) => r.id === "zw.star.tham-lang.menh.ham")).toBe(false);
    expect(reviewedOnly.some((r) => r.id === "zw.star.tu-vi.menh")).toBe(false);

    const withDraft = selectRules(testBundle, { bazi, ziwei, facts }, { includeDraft: true });
    expect(withDraft.some((r) => r.id === "test.draft.rule")).toBe(true);
  });

  it("tôn trọng giới hạn maxChars", () => {
    const limited = selectRules(committedBundle, { bazi, ziwei, facts }, { maxChars: 300 });
    const total = limited.reduce((acc, r) => acc + r.body.length, 0);
    expect(total).toBeLessThanOrEqual(300);
    expect(limited.length).toBeGreaterThan(0);
  });

  it("buildSystemPrompt dùng dynamicKnowledge ở chế độ legacy và selectedRulesText ở chế độ structured", () => {
    const legacy = buildSystemPrompt({
      systemPrompt: "SYS",
      dynamicKnowledge: "LEGACY_MD",
      chartContext: "CHART",
      knowledgeMode: "legacy",
      selectedRulesText: "[K.x] STRUCTURED_RULE",
    });
    expect(legacy).toContain("LEGACY_MD");
    expect(legacy).not.toContain("STRUCTURED_RULE");

    const rules = selectRules(committedBundle, { bazi, ziwei, facts });
    const structured = buildSystemPrompt({
      systemPrompt: "SYS",
      dynamicKnowledge: "LEGACY_MD",
      chartContext: "CHART",
      knowledgeMode: "structured",
      selectedRulesText: formatSelectedRules(rules),
    });
    expect(structured).toContain("[K.bz.nguyen-ly.nguyet-lenh]");
    expect(structured).not.toContain("LEGACY_MD");
  });
});
