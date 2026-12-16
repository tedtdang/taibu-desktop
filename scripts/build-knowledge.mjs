import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ALLOWED_WHEN_KEYS = new Set([
  "stars",
  "palaces",
  "brightness",
  "mutagens",
  "cuc",
  "dayMasterStem",
  "strength",
]);

const CJK_RE = /[\u4E00-\u9FFF\u3400-\u4DBF\u3040-\u30FF\uAC00-\uD7AF]/;
const LATEX_RE = /\$[^$]+\$|\\[a-zA-Z]+/;
const BRANCH_WORD_RE =
  /(?<![\p{L}\p{N}])(Tý|Sửu|Dần|Mão|Thìn|Tỵ|Ngọ|Mùi|Thân|Dậu|Tuất|Hợi)(?![\p{L}\p{N}])/u;
const MAX_BODY_CHARS = 600;
// Verified against iztro across all 12 branches: these 4 major stars never have "Hãm" brightness.
const STARS_WITHOUT_HAM = new Set(["Tử Vi", "Thiên Phủ", "Thất Sát", "Vũ Khúc"]);

function stripQuotes(s) {
  const t = s.trim();
  if (
    (t.startsWith('"') && t.endsWith('"')) ||
    (t.startsWith("'") && t.endsWith("'"))
  ) {
    return t.slice(1, -1);
  }
  return t;
}

function parseInlineArray(raw) {
  const inner = raw.slice(1, -1).trim();
  if (!inner) return [];
  return inner.split(",").map((item) => stripQuotes(item)).filter(Boolean);
}

export function extractValidNamesFromTranslations(translationsSource) {
  const stars = new Set();
  const palaces = new Set();
  const brightness = new Set();

  const extractMapValues = (constName, targetSet) => {
    const re = new RegExp(`export const ${constName}[^=]*=\\s*\\{([\\s\\S]*?)\\r?\\n\\};`);
    const match = translationsSource.match(re);
    if (!match) return;
    for (const m of match[1].matchAll(/:\s*"([^"]+)"/g)) {
      targetSet.add(m[1]);
    }
  };

  extractMapValues("STAR_VI", stars);
  extractMapValues("PALACE_VI", palaces);
  extractMapValues("BRIGHTNESS_VI", brightness);

  return { stars, palaces, brightness };
}

export function parseRuleMarkdown(raw, fileName = "unknown.md") {
  const normalized = raw.replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    throw new Error(`${fileName}: Thiếu YAML front matter (--- ... ---)`);
  }

  const [, yamlText, bodyRaw] = match;
  const body = bodyRaw.trim();
  const meta = { when: {} };
  let inWhen = false;

  for (const rawLine of yamlText.split("\n")) {
    if (!rawLine.trim() || rawLine.trim().startsWith("#")) continue;
    const indent = rawLine.match(/^(\s*)/)[1].length;
    const line = rawLine.trim();

    if (indent === 0) {
      inWhen = false;
      const colonIdx = line.indexOf(":");
      if (colonIdx === -1) {
        throw new Error(`${fileName}: Dòng YAML không hợp lệ: "${line}"`);
      }
      const key = line.slice(0, colonIdx).trim();
      const val = line.slice(colonIdx + 1).trim();

      if (key === "when") {
        if (val === "{}") {
          meta.when = {};
        } else if (val === "") {
          inWhen = true;
        } else {
          throw new Error(`${fileName}: Giá trị 'when' không hợp lệ: "${val}"`);
        }
      } else if (key === "priority") {
        const num = Number(val);
        if (!Number.isInteger(num)) {
          throw new Error(`${fileName}: 'priority' phải là số nguyên, nhận "${val}"`);
        }
        meta.priority = num;
      } else {
        meta[key] = stripQuotes(val);
      }
    } else if (inWhen) {
      const colonIdx = line.indexOf(":");
      if (colonIdx === -1) {
        throw new Error(`${fileName}: Dòng 'when' không hợp lệ: "${line}"`);
      }
      const key = line.slice(0, colonIdx).trim();
      const val = line.slice(colonIdx + 1).trim();
      if (!ALLOWED_WHEN_KEYS.has(key)) {
        throw new Error(`${fileName}: Khóa 'when.${key}' không được phép`);
      }
      if (val.startsWith("[") && val.endsWith("]")) {
        meta.when[key] = parseInlineArray(val);
      } else {
        meta.when[key] = [stripQuotes(val)];
      }
    } else {
      throw new Error(`${fileName}: Thụt lề YAML không hợp lệ: "${line}"`);
    }
  }

  return {
    id: meta.id,
    system: meta.system,
    status: meta.status,
    priority: meta.priority,
    when: meta.when,
    body,
    fileName,
  };
}

export function validateRules(rules, validNames) {
  const seenIds = new Set();

  for (const rule of rules) {
    const label = rule.fileName || rule.id || "unknown";
    if (!rule.id || typeof rule.id !== "string") {
      throw new Error(`${label}: Thiếu 'id'`);
    }
    if (seenIds.has(rule.id)) {
      throw new Error(`${label}: Trùng 'id' "${rule.id}"`);
    }
    seenIds.add(rule.id);

    if (rule.system !== "tuvi" && rule.system !== "batu") {
      throw new Error(`${label}: 'system' phải là "tuvi" hoặc "batu"`);
    }
    if (rule.status !== "draft" && rule.status !== "reviewed") {
      throw new Error(`${label}: 'status' phải là "draft" hoặc "reviewed"`);
    }
    if (!Number.isInteger(rule.priority)) {
      throw new Error(`${label}: 'priority' phải là số nguyên`);
    }
    if (!rule.body) {
      throw new Error(`${label}: Nội dung quy tắc không được rỗng`);
    }
    if (rule.body.length > MAX_BODY_CHARS) {
      throw new Error(
        `${label}: Nội dung quá dài (${rule.body.length}/${MAX_BODY_CHARS} ký tự)`
      );
    }
    if (CJK_RE.test(rule.body)) {
      throw new Error(`${label}: Nội dung chứa ký tự chữ Hán/Nhật/Hàn`);
    }
    if (LATEX_RE.test(rule.body)) {
      throw new Error(`${label}: Nội dung chứa LaTeX`);
    }
    if (rule.id.startsWith("zw.star.")) {
      const branchMatch = rule.body.match(BRANCH_WORD_RE);
      if (branchMatch) {
        throw new Error(
          `${label}: Quy tắc zw.star.* không được ghi Địa Chi "${branchMatch[1]}" trong nội dung`
        );
      }
    }

    for (const [k, arr] of Object.entries(rule.when || {})) {
      if (!ALLOWED_WHEN_KEYS.has(k)) {
        throw new Error(`${label}: Khóa 'when.${k}' không hợp lệ`);
      }
      if (!Array.isArray(arr)) {
        throw new Error(`${label}: 'when.${k}' phải là danh sách`);
      }
      if (k === "stars" && validNames?.stars) {
        for (const s of arr) {
          if (!validNames.stars.has(s)) {
            throw new Error(`${label}: Tên sao "${s}" không có trong translations.ts`);
          }
        }
      }
      if (k === "palaces" && validNames?.palaces) {
        for (const p of arr) {
          if (!validNames.palaces.has(p)) {
            throw new Error(`${label}: Tên cung "${p}" không có trong translations.ts`);
          }
        }
      }
      if (k === "brightness" && validNames?.brightness) {
        for (const b of arr) {
          if (!validNames.brightness.has(b)) {
            throw new Error(`${label}: Độ sáng "${b}" không có trong BRIGHTNESS_VI`);
          }
        }
      }
    }
    if (
      rule.id.startsWith("zw.star.") &&
      rule.when?.stars?.length &&
      rule.when?.brightness?.includes("Hãm") &&
      rule.when.stars.every((s) => STARS_WITHOUT_HAM.has(s))
    ) {
      throw new Error(
        `${label}: Quy tắc "${rule.id}" dùng điều kiện Hãm nhưng sao [${rule.when.stars.join(", ")}] không bao giờ Hãm trong iztro`
      );
    }
  }
}

export function buildKnowledgeBundle(rootDir) {
  const rulesDir = path.join(rootDir, "knowledge", "rules");
  const translationsPath = path.join(rootDir, "src", "engine", "translations.ts");
  const translationsSource = fs.readFileSync(translationsPath, "utf8");
  const validNames = extractValidNamesFromTranslations(translationsSource);

  const files = fs
    .readdirSync(rulesDir)
    .filter((f) => f.endsWith(".md"))
    .sort();

  const rules = files.map((file) => {
    const raw = fs.readFileSync(path.join(rulesDir, file), "utf8");
    return parseRuleMarkdown(raw, file);
  });

  validateRules(rules, validNames);

  const sorted = [...rules]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(({ fileName: _f, ...rest }) => rest);

  return {
    version: 1,
    ruleCount: sorted.length,
    rules: sorted,
  };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const bundle = buildKnowledgeBundle(rootDir);
  const outPath = path.join(rootDir, "public", "knowledge.bundle.json");
  fs.writeFileSync(outPath, JSON.stringify(bundle, null, 2) + "\n", "utf8");
  console.log(
    `Built ${bundle.ruleCount} rules -> ${path.relative(rootDir, outPath)}`
  );
}
