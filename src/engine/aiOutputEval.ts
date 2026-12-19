import type { BaziChart, ZiweiChart } from "../types/chart";
import type { ChartFacts } from "./chartFacts";
import { TEN_GOD_NAMES as TEN_GODS, tenGodOf } from "./tenGods";

export { tenGodOf };

export type AiEvalSeverity = "error" | "warning";

export type AiEvalCode =
  | "CJK"
  | "LATEX"
  | "HTML"
  | "ENGLISH"
  | "UNKNOWN_FACT_ID"
  | "NO_FACT_CITATION"
  | "WRONG_PILLAR"
  | "WRONG_DAY_MASTER"
  | "WRONG_CUC"
  | "WRONG_TEN_GOD"
  | "WRONG_BODY_PALACE"
  | "STRENGTH_CONTRADICTION"
  | "TPTC_VIOLATION"
  | "WRONG_PHI_HOA"
  | "MISSING_SECTION";

export interface AiEvalFinding {
  code: AiEvalCode;
  severity: AiEvalSeverity;
  message: string;
  excerpt?: string;
}

export interface AiOutputEvalResult {
  passed: boolean;
  errors: number;
  warnings: number;
  citedFactIds: string[];
  findings: AiEvalFinding[];
}

export interface AiOutputEvalInput {
  bazi: BaziChart;
  ziwei: ZiweiChart;
  facts: ChartFacts;
}

export interface AiOutputEvalOptions {
  expectStructure?: boolean;
  expectSteps?: boolean;
}

const STEMS = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
const BRANCHES = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];
const ELEMENTS = ["Mộc", "Hỏa", "Thổ", "Kim", "Thủy"];
const CUCS = ["Thủy Nhị Cục", "Mộc Tam Cục", "Kim Tứ Cục", "Thổ Ngũ Cục", "Hỏa Lục Cục"];
const PALACE_ALIASES: Record<string, string> = { "Giao Hữu": "Nô Bộc" };
const REQUIRED_SECTIONS: string[][] = [
  ["Tổng quan"],
  ["Điểm mạnh", "Cát tinh"],
  ["Thách thức", "Sát tinh"],
  ["Vận hạn", "Lời khuyên"],
];
const STATIC_FACT_IDS = [
  "F.BZ.STRENGTH",
  "F.BZ.INTERACTIONS",
  "F.BZ.YEARLY",
  "F.BZ.TEN_GODS",
  "F.ZW.MENH_THAN",
  "F.ZW.NGU_HANH",
  "F.ZW.PHI_HOA",
  "F.ZW.TUAN_TRIET",
  "F.ZW.HOROSCOPE",
];

const CJK_RE = /[぀-ヿ㐀-䶿一-鿿가-힯豈-﫿]/u;
const LATEX_RE = /\$[^$\n]*\\[a-zA-Z]+[^$\n]*\$|\\(?:rightarrow|Rightarrow|leftrightarrow|textbf|text|mathrm|frac)(?![a-zA-Z])/;
const ENGLISH_RE = /(?<![\p{L}])(?:the|and|with|your|energy|career|wealth|element|strong|weak|however)(?![\p{L}])/iu;
const FACT_ID_RE = /F\.(?:BZ|ZW)\.[A-Z_]+(?:\.[\p{L}]+)?/gu;
const NEGATION_RE = /(?<!(?:Địa|Thiên|địa|thiên)\s)(?<![\p{L}])(?:không|chẳng|chưa|chả)(?![\p{L}])(?!\s+(?:Vong|vong|gian))/iu;
const STAR_CONTEXT_AFTER_TU_VI = /^\s*(?:\(|[–\-,+&/]|và\s|Hóa|tọa|tại|ở|cư|đóng|thủ|đồng|chiếu|hội|xung|củng|$)/u;
const WORD_END = "(?![\\p{L}])";
const CLAIM_RE = /chiếu|hội tụ|quy tụ|hội về/iu;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const alt = (items: string[]) =>
  [...items].sort((a, b) => b.length - a.length).map(escapeRe).join("|");

const OLD_TONE_PAIRS: Array<[string, string]> = [
  ["oà", "òa"], ["oá", "óa"], ["oả", "ỏa"], ["oã", "õa"], ["oạ", "ọa"],
  ["oè", "òe"], ["oé", "óe"], ["oẻ", "ỏe"], ["oẽ", "õe"], ["oẹ", "ọe"],
  ["uỳ", "ùy"], ["uý", "úy"], ["uỷ", "ủy"], ["uỹ", "ũy"], ["uỵ", "ụy"],
];
const capitalize = (s: string) => s[0].toUpperCase() + s.slice(1);
const OLD_TONE = OLD_TONE_PAIRS.flatMap(([from, to]) => [
  [new RegExp(`${from}(?![\\p{L}])`, "gu"), to] as const,
  [new RegExp(`${capitalize(from)}(?![\\p{L}])`, "gu"), capitalize(to)] as const,
]);

export function normalizeVietnamese(text: string): string {
  let out = text.normalize("NFC");
  for (const [re, to] of OLD_TONE) out = out.replace(re, to);
  return out.replace(/\*\*|__|`/g, "");
}

function sentenceAround(text: string, index: number): string {
  const start = Math.max(text.lastIndexOf("\n", index), text.lastIndexOf(". ", index) + 1, 0);
  const endCandidates = [text.indexOf("\n", index), text.indexOf(". ", index)].filter((i) => i >= 0);
  const end = endCandidates.length ? Math.min(...endCandidates) + 1 : text.length;
  return text.slice(start, end).replace(/\s+/g, " ").trim().slice(0, 240);
}

function excerptAround(text: string, index: number, length: number): string {
  return text.slice(Math.max(0, index - 30), Math.min(text.length, index + length + 30)).replace(/\s+/g, " ").trim();
}

function topLevelSegments(clause: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < clause.length; i++) {
    const ch = clause[i];
    if (ch === "(" || ch === "[") depth++;
    else if ((ch === ")" || ch === "]") && depth > 0) depth--;
    else if (ch === "," && depth === 0) {
      out.push(clause.slice(start, i));
      start = i + 1;
    }
  }
  out.push(clause.slice(start));
  return out.map((s) => s.trim()).filter(Boolean);
}

function splitClauses(text: string): string[] {
  return text
    .split(/[!?;\n|]+|\.(?=\s|$)|,\s*(?=(?:còn|nhưng|trong khi|tuy nhiên|đồng thời)\s)/iu)
    .map((s) => s.trim())
    .filter(Boolean);
}

const MUTAGENS = ["Lộc", "Quyền", "Khoa", "Kỵ"];
const MUTAGEN_AFTER_STAR = `\\s+(?:Hóa\\s+)?(${MUTAGENS.join("|")})(?!\\s*Tồn)${WORD_END}`;

interface PhiHoaClaim {
  source?: string;
  pairs: Array<{ star: string; mutagen: string; index: number }>;
}

function parsePhiHoa(clause: string, palaceAlt: string, starAlt: string): PhiHoaClaim {
  const sourceRe = new RegExp(
    `(?:từ\\s+(?:cung\\s+)?(${palaceAlt})${WORD_END})|(?:(${palaceAlt})\\s*\\(\\s*(?:Can\\s+)?(?:${alt(STEMS)})\\s*\\))|(?:(${palaceAlt})\\s+Can\\s+(?:${alt(STEMS)}))`,
    "u"
  );
  const m = sourceRe.exec(clause);
  const source = m ? m[1] ?? m[2] ?? m[3] : undefined;
  const pairs: PhiHoaClaim["pairs"] = [];
  for (const p of clause.matchAll(new RegExp(`(?<![\\p{L}])(${starAlt})${MUTAGEN_AFTER_STAR}`, "gu"))) {
    pairs.push({ star: p[1], mutagen: p[2], index: p.index });
  }
  for (const p of clause.matchAll(new RegExp(`Hóa\\s+(${MUTAGENS.join("|")})\\s+(?:vào\\s+)?(${starAlt})${WORD_END}`, "gu"))) {
    pairs.push({ star: p[2], mutagen: p[1], index: p.index });
  }
  return { source, pairs };
}

const EXPLICIT_PHI_RE = /Phi\s+Hóa|Tự\s+Hóa|hóa\s+nhập|F\.ZW\.PHI_HOA|(?<![\p{L}])Can\s+\p{Lu}/iu;

function natalMutagenOf(ziwei: ZiweiChart, star: string): string | undefined {
  for (const p of ziwei.palaces) {
    const s = [...p.majorStars, ...p.minorStars].find((x) => x.name === star);
    if (s) return s.mutagen;
  }
  return undefined;
}

function checkPhiHoa(clause: string, claim: PhiHoaClaim, ziwei: ZiweiChart, palaceAlt: string, add: (f: AiEvalFinding) => void) {
  if (!claim.source || claim.pairs.length === 0) return;
  if (!EXPLICIT_PHI_RE.test(clause)) {
    claim.pairs = claim.pairs.filter((pair) => natalMutagenOf(ziwei, pair.star) !== pair.mutagen);
    if (claim.pairs.length === 0) return;
  }
  const src = ziwei.palaces.find((p) => p.name === claim.source);
  if (!src) return;
  const stemMatch = new RegExp(`${escapeRe(claim.source)}\\s*(?:\\(\\s*)?(?:Can\\s+)?(${alt(STEMS)})`, "u").exec(clause);
  if (stemMatch && stemMatch[1] !== src.heavenlyStem) {
    add({
      code: "WRONG_PHI_HOA",
      severity: "error",
      message: `Can cung ${src.name} là ${src.heavenlyStem}, không phải ${stemMatch[1]}.`,
      excerpt: clause.slice(0, 200),
    });
    return;
  }
  for (const pair of claim.pairs) {
    const fly = src.phiHoa.find((f) => f.mutagen === pair.mutagen);
    if (!fly) continue;
    if (fly.star !== pair.star) {
      add({
        code: "WRONG_PHI_HOA",
        severity: "error",
        message: `Can ${src.heavenlyStem} của cung ${src.name} hóa ${pair.mutagen} vào ${fly.star} (→ ${fly.isSelf ? "Tự Hóa" : fly.toPalace}), không phải ${pair.star}.`,
        excerpt: clause.slice(0, 200),
      });
      continue;
    }
    const target = new RegExp(`(?:→|vào|nhập|chiếu(?:\\s+(?:về|sang|vào))?)\\s*(?:cung\\s+)?(${palaceAlt})${WORD_END}`, "u").exec(
      clause.slice(pair.index)
    )?.[1];
    if (target && target !== fly.toPalace) {
      add({
        code: "WRONG_PHI_HOA",
        severity: "error",
        message: `${src.name} hóa ${pair.mutagen} ${pair.star} → ${fly.isSelf ? "Tự Hóa tại bản cung" : fly.toPalace}, không phải ${target}.`,
        excerpt: clause.slice(0, 200),
      });
    }
  }
}

function checkTptc(text: string, { ziwei, facts }: AiOutputEvalInput, add: (f: AiEvalFinding) => void) {
  const palaceNames = ziwei.palaces.map((p) => p.name).filter((n) => n !== "Thân");
  const allNames = [...palaceNames, ...Object.keys(PALACE_ALIASES)];
  const canonical = (n: string) => PALACE_ALIASES[n] ?? n;
  const palaceRe = new RegExp(`(?<![\\p{L}])(${alt(allNames)})${WORD_END}`, "gu");
  const targetAfterRe = new RegExp(
    `(?:chiếu|hội tụ|quy tụ|hội)\\s+(?:(?:về|vào|tới|đến|lên|thẳng)\\s+)*(?:(?:cung|bản cung)\\s+)?(${alt(allNames)})${WORD_END}`,
    "u"
  );

  const starPalace = new Map<string, string>();
  for (const p of ziwei.palaces) {
    for (const st of [...p.majorStars, ...p.minorStars]) starPalace.set(st.name, p.name);
  }
  const starRe = new RegExp(`(?<![\\p{L}])(${alt([...starPalace.keys()])})${WORD_END}`, "gu");
  const tptcByName = new Map(
    facts.ziwei.tptcByPalace.map((t) => [
      t.palaceName,
      new Set([t.palaceName, ...t.tamHop.map((p) => p.name), t.xungChieu?.name].filter(Boolean) as string[]),
    ])
  );

  const explicitTptcRe = new RegExp(
    `tam\\s+phương\\s+tứ\\s+chính\\s+(?:của\\s+)?(?:cung\\s+)?(${alt(allNames)})${WORD_END}`,
    "iu"
  );
  const findTarget = (clause: string): string => {
    const explicit = explicitTptcRe.exec(clause)?.[1];
    if (explicit) return canonical(explicit);
    const after = targetAfterRe.exec(clause)?.[1];
    if (after) return canonical(after);
    const passive = /(?<![\p{L}])(?:được|(?<!(?:xác|thừa|công|ghi)\s)nhận)(?![\p{L}])/iu.exec(clause);
    if (passive) {
      const before = [...clause.slice(0, passive.index).matchAll(palaceRe)].at(-1)?.[1];
      if (before) return canonical(before);
    }
    const allFacts = [...clause.matchAll(/\[F\.([^\]]+)\]/gu)].map((m) => m[1]);
    if (allFacts.length > 0 && allFacts.every((f) => /^ZW\.TPTC\.(\p{L}+)$/u.test(f))) {
      const cited = new Set(allFacts.map((f) => f.slice("ZW.TPTC.".length)));
      if (cited.size === 1) {
        const palace = branchPalace.get([...cited][0]);
        if (palace) return palace;
      }
    }
    return /(?<![\p{L}])Mệnh(?![\p{L}])/u.test(clause) ? "Mệnh" : "";
  };

  const palaceAlt = alt(allNames);
  const starAlt = alt([...starPalace.keys()]);

  const listLeftoverRe = new RegExp(`\\([^)]*\\)|\\[[^\\]]*\\]|(?<![\\p{L}])(?:${palaceAlt}|${starAlt}|và|có|cùng|Hóa|${MUTAGENS.join("|")})${WORD_END}|[+–\\-:→\\s*]`, "gu");
  const isList = (seg: string) => seg.replace(listLeftoverRe, "").trim() === "";

  const branchPalace = new Map(ziwei.palaces.map((p) => [p.earthlyBranch, p.name]));
  const subClaimRe = new RegExp(
    `(?:và\\s+)?(tam hợp|đối cung|xung chiếu)\\s+(?:có|là|gồm)\\s+((?:(?!(?:và\\s+)?(?:tam hợp|đối cung|xung chiếu)\\s+(?:có|là|gồm))(?:[^\\[]|\\[(?!F\\.ZW\\.TPTC)))*?)\\[F\\.ZW\\.TPTC\\.(\\p{L}+)\\]`,
    "giu"
  );

  for (const originalClause of splitClauses(text)) {
    let rawClause = originalClause;
    for (const sub of originalClause.matchAll(subClaimRe)) {
      const owner = branchPalace.get(sub[3]);
      const t = facts.ziwei.tptcByPalace.find((x) => x.palaceName === owner);
      if (!owner || !t) continue;
      const namesOwner = [...sub[2].matchAll(palaceRe)].some((m) => canonical(m[1]) === owner);
      const group = namesOwner
        ? [owner]
        : /tam hợp/iu.test(sub[1])
          ? t.tamHop.map((p) => p.name)
          : [t.xungChieu?.name ?? ""];
      const bad = [...sub[2].matchAll(starRe)]
        .map((m) => m[1])
        .filter((star) => !(m => m && group.includes(m))(starPalace.get(star)));
      if (bad.length > 0) {
        add({
          code: "TPTC_VIOLATION",
          severity: "error",
          message: `Nói ${sub[1]} của ${owner} có ${bad.join(", ")}, nhưng ${sub[1]} của ${owner} là: ${group.join(", ")}.`,
          excerpt: sub[0].slice(0, 200),
        });
      }
      rawClause = rawClause.replace(sub[0], " ");
    }
    const segments = topLevelSegments(rawClause);
    const phiBySeg = segments.map((seg) => parsePhiHoa(seg, palaceAlt, starAlt));
    segments.forEach((seg, i) => checkPhiHoa(seg, phiBySeg[i], ziwei, palaceAlt, add));

    const clause = rawClause
      .replace(new RegExp(`(?:Mệnh|Thân)\\s+chủ\\s*:?\\s*(?:${starAlt})`, "gu"), " ")
      .replace(/chiếu\s*\/\s*giáp|giáp\s*\/\s*chiếu/giu, " ");
    const claim = CLAIM_RE.exec(clause);
    if (!claim || NEGATION_RE.test(clause.slice(0, claim.index))) continue;
    if (
      clause.includes("[F.ZW.PHI_HOA]") &&
      /phi\s+hóa|Hóa\s+(?:Lộc|Quyền|Khoa|Kỵ)/iu.test(
        clause.slice(Math.max(0, claim.index - 60), claim.index + claim[0].length)
      )
    ) {
      continue;
    }
    const target = findTarget(clause);
    const allowed = tptcByName.get(target);
    if (!allowed) continue;

    const picked = new Set<number>();
    segments.forEach((seg, i) => {
      if (!CLAIM_RE.test(seg)) return;
      picked.add(i);
      for (let j = i - 1; j >= 0 && isList(segments[j]); j--) picked.add(j);
      for (let j = i + 1; j < segments.length && isList(segments[j]); j++) picked.add(j);
    });
    if (picked.size === 0) segments.forEach((_, i) => picked.add(i));

    const offenders = new Set<string>();
    for (const i of [...picked].sort((a, b) => a - b)) {
      const seg = segments[i]
        .replace(new RegExp(`(?:Mệnh|Thân)\\s+chủ\\s*:?\\s*(?:${starAlt})`, "gu"), " ")
        .replace(/chiếu\s*\/\s*giáp|giáp\s*\/\s*chiếu/giu, " ");
      const segClaim = CLAIM_RE.exec(seg);
      let scanSeg = seg;
      if (segClaim) {
        const afterStart = segClaim.index + segClaim[0].length;
        const cut = /(?:\s|^)(?:và\s+)?(?:tam hợp|hợp)\s+(?:với|cùng)\s/iu.exec(seg.slice(afterStart));
        if (cut) scanSeg = seg.slice(0, afterStart + cut.index);
      }
      const phi = phiBySeg[i];
      const mutagenStars = new Set(phi.pairs.map((p) => p.star));
      for (const m of scanSeg.matchAll(palaceRe)) {
        const name = canonical(m[1]);
        if (phi.pairs.length > 0 && name === phi.source) continue;
        if (!allowed.has(name)) offenders.add(`cung ${name}`);
      }
      for (const m of scanSeg.matchAll(starRe)) {
        if (m[1] === "Tử Vi" && !STAR_CONTEXT_AFTER_TU_VI.test(scanSeg.slice(m.index + m[0].length))) continue;
        const home = starPalace.get(m[1]);
        if (phi.source && mutagenStars.has(m[1]) && home === target) continue;
        if (home && !allowed.has(home)) offenders.add(`${m[1]} (ở ${home})`);
      }
    }
    if (offenders.size > 0) {
      add({
        code: "TPTC_VIOLATION",
        severity: "error",
        message: `Nói ${[...offenders].join(", ")} chiếu/hội về ${target}, nhưng Tam Phương Tứ Chính của ${target} chỉ gồm: ${[
          ...allowed,
        ].join(", ")}.`,
        excerpt: clause.slice(0, 200),
      });
    }
  }
}

export function evaluateAiOutput(
  rawText: string,
  input: AiOutputEvalInput,
  options: AiOutputEvalOptions = {}
): AiOutputEvalResult {
  const findings: AiEvalFinding[] = [];
  const add = (f: AiEvalFinding) => findings.push(f);
  const { bazi, ziwei, facts } = input;

  const cjk = CJK_RE.exec(rawText);
  if (cjk) {
    const count = rawText.match(new RegExp(CJK_RE.source, "gu"))?.length ?? 1;
    add({ code: "CJK", severity: "error", message: `Có ${count} ký tự chữ Hán/Nhật/Hàn.`, excerpt: excerptAround(rawText, cjk.index, 1) });
  }
  const latex = LATEX_RE.exec(rawText);
  if (latex) add({ code: "LATEX", severity: "error", message: "Có cú pháp LaTeX thô.", excerpt: latex[0] });
  if (/<br\s*\/?>/i.test(rawText)) add({ code: "HTML", severity: "warning", message: "Có thẻ HTML <br>." });

  const text = normalizeVietnamese(rawText);
  const english = ENGLISH_RE.exec(text.replace(FACT_ID_RE, ""));
  if (english) add({ code: "ENGLISH", severity: "warning", message: `Có từ tiếng Anh "${english[0]}".`, excerpt: excerptAround(text, english.index, english[0].length) });

  const validIds = new Set([...STATIC_FACT_IDS, ...facts.ziwei.tptcByPalace.map((t) => t.id)]);
  const cited = [...new Set([...text.matchAll(FACT_ID_RE)].map((m) => m[0]))];
  for (const id of cited) {
    if (!validIds.has(id)) add({ code: "UNKNOWN_FACT_ID", severity: "error", message: `Trích dẫn Fact ID không tồn tại: ${id}.` });
  }
  if (options.expectStructure && cited.length === 0) {
    add({ code: "NO_FACT_CITATION", severity: "warning", message: "Không trích dẫn Fact ID nào (F.BZ.*, F.ZW.*)." });
  }

  const stemAlt = alt(STEMS);
  const branchAlt = alt(BRANCHES);
  for (const pillar of bazi.pillars) {
    const re = new RegExp(
      `trụ\\s+${pillar.label}${WORD_END}\\s*(?:là\\s+|[:(—–-]\\s*)?(${stemAlt})\\s+(${branchAlt})${WORD_END}`,
      "giu"
    );
    for (const m of text.matchAll(re)) {
      const said = `${m[1]} ${m[2]}`;
      if (said.toLowerCase() !== pillar.stemBranch.toLowerCase()) {
        add({ code: "WRONG_PILLAR", severity: "error", message: `Trụ ${pillar.label} ghi ${said}, đúng là ${pillar.stemBranch}.`, excerpt: m[0] });
      }
    }
  }
  for (const m of text.matchAll(new RegExp(`nhật chủ\\s+(?:là\\s+)?(${stemAlt})${WORD_END}`, "giu"))) {
    if (m[1].toLowerCase() !== bazi.dayMaster.toLowerCase()) {
      add({ code: "WRONG_DAY_MASTER", severity: "error", message: `Nhật chủ ghi ${m[1]}, đúng là ${bazi.dayMaster}.`, excerpt: m[0] });
    }
  }

  const tenGodRe = new RegExp(
    `(?<![\\p{L}])(${stemAlt})(?:\\s+(?:${alt(ELEMENTS)}))?\\s*\\(\\s*(${alt(TEN_GODS)})\\s*\\)`,
    "gu"
  );
  for (const m of text.matchAll(tenGodRe)) {
    const expected = tenGodOf(bazi.dayMaster, m[1]);
    if (expected && m[2] !== expected) {
      add({ code: "WRONG_TEN_GOD", severity: "error", message: `${m[1]} là ${expected} với Nhật chủ ${bazi.dayMaster}, không phải ${m[2]}.`, excerpt: m[0] });
    }
  }

  const body = ziwei.bodyPalaceName;
  const sameRe = /Mệnh\s*(?:và|[–\-/&])?\s*Thân\s+đồng\s+cung/giu;
  for (const m of text.matchAll(sameRe)) {
    if (body !== "Mệnh") {
      add({ code: "WRONG_BODY_PALACE", severity: "error", message: `Nói Mệnh Thân đồng cung, nhưng Thân cư ${body}.`, excerpt: m[0] });
    }
  }
  const palaceNames = ziwei.palaces.map((p) => p.name).filter((n) => n !== "Thân");
  const bodyAtRe = new RegExp(`(?<![\\p{L}])(?<!(?:${stemAlt})\\s)Thân\\s+(?:cư|tại|ở|nằm ở)\\s+(?:cung\\s+)?(${alt(palaceNames)})${WORD_END}`, "gu");
  for (const m of text.matchAll(bodyAtRe)) {
    if (m[1] !== body) {
      add({ code: "WRONG_BODY_PALACE", severity: "error", message: `Nói Thân cư ${m[1]}, đúng là ${body}.`, excerpt: m[0] });
    }
  }

  for (const m of text.matchAll(new RegExp(`(?<![\\p{L}])(${alt(CUCS)})${WORD_END}`, "giu"))) {
    if (m[1].toLowerCase() !== ziwei.fiveElementsClass.toLowerCase()) {
      add({ code: "WRONG_CUC", severity: "error", message: `Ghi ${m[1]}, đúng là ${ziwei.fiveElementsClass}.`, excerpt: m[0] });
    }
  }

  const label = facts.bazi.strengthLabel;
  if (label !== "Trung bình") {
    const claims: Array<{ index: number; length: number; word: string }> = [];
    const dmRe = /nhật chủ((?:\s+[\p{L}()]+){0,3}?)\s+(vượng|nhược|cường|yếu|mạnh)(?![\p{L}/])/giu;
    for (const m of text.matchAll(dmRe)) {
      if (/(?<![\p{L}])(?:không|chẳng|chưa|bất|quá|khi|nếu|bị|hao|tán|khắc|chế|tổn)(?![\p{L}])/iu.test(m[1] ?? "")) continue;
      if (/^\s*(?:lên|hơn|thêm|dần|ra)(?![\p{L}])/iu.test(text.slice(m.index + m[0].length))) continue;
      if (/(?:khắc|chế|hao|tổn|tiết|sinh|trợ|phù|giúp|kìm|làm|đè|ép)\s*$/iu.test(text.slice(Math.max(0, m.index - 12), m.index))) continue;
      claims.push({ index: m.index, length: m[0].length, word: m[2] });
    }
    const thanRe = /(?<![\p{L}])(?<!(?:bản|thể|cơ)\s)thân\s+(vượng|nhược|cường)(?![\p{L}])(?!\s*\/)/giu;
    for (const m of text.matchAll(thanRe)) claims.push({ index: m.index, length: m[0].length, word: m[1] });

    for (const c of claims) {
      const said = /vượng|cường|mạnh/iu.test(c.word) ? "Vượng" : "Nhược";
      if (said !== label) {
        add({
          code: "STRENGTH_CONTRADICTION",
          severity: "error",
          message: `Nói Nhật chủ ${said}, nhưng F.BZ.STRENGTH tính ra ${label}.`,
          excerpt: sentenceAround(text, c.index),
        });
      }
    }
  }

  checkTptc(text, input, add);

  if (options.expectStructure) {
    const headings = text
      .split("\n")
      .filter((l) => /^\s*(?:#{1,6}\s|\d+[.)]\s|[-*]\s*\(?\d)/.test(l) || l.trim().length < 80)
      .join("\n")
      .toLowerCase();
    for (const options of REQUIRED_SECTIONS) {
      if (!options.some((o) => headings.includes(o.toLowerCase()))) {
        add({ code: "MISSING_SECTION", severity: "warning", message: `Thiếu mục "${options.join(" / ")}" trong cấu trúc 4 phần.` });
      }
    }
  }

  if (options.expectSteps) {
    for (const n of [1, 2, 3, 4]) {
      if (!new RegExp(`^\\s*#{1,6}\\s*Bước\\s*${n}(?![0-9])`, "imu").test(text)) {
        add({ code: "MISSING_SECTION", severity: "warning", message: `Thiếu mục "Bước ${n}".` });
      }
    }
    if (cited.length === 0) {
      add({ code: "NO_FACT_CITATION", severity: "warning", message: "Không trích dẫn Fact ID nào (F.BZ.*, F.ZW.*)." });
    }
  }

  const errors = findings.filter((f) => f.severity === "error").length;
  return {
    passed: errors === 0,
    errors,
    warnings: findings.length - errors,
    citedFactIds: cited,
    findings,
  };
}
