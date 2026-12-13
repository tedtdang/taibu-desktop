import { sanitizeHanViet } from "./hanVietSanitizer";

export interface OutputLintResult {
  cleanText: string;
  warnings: string[];
}

const CJK_RE = /[぀-ヿ㐀-䶿一-鿿가-힯豈-﫿]/u;

export function lintAiOutput(text: string): OutputLintResult {
  const warnings: string[] = [];

  if (/\$[^$]*\\(?:rightarrow|to|Rightarrow|leftrightarrow|textbf|text)[^$]*\$/.test(text)) {
    warnings.push("Đầu ra chứa LaTeX thô (đã tự động chuyển sang Unicode).");
  }

  const { text: sanitized, replaced } = sanitizeHanViet(text);
  if (replaced > 0) {
    warnings.push(`Đã chuyển ${replaced} cụm chữ Hán sang Hán-Việt.`);
  }
  if (CJK_RE.test(sanitized)) {
    warnings.push("Đầu ra có chứa ký tự chữ Hán chưa chuyển được.");
  }

  const cleanText = sanitized
    .replace(/\$\s*\\rightarrow\s*\$/g, "→")
    .replace(/\$\s*\\to\s*\$/g, "→")
    .replace(/\$\s*\\Rightarrow\s*\$/g, "⇒")
    .replace(/\$\s*\\leftrightarrow\s*\$/g, "↔")
    .replace(/\\rightarrow/g, "→")
    .replace(/\\Rightarrow/g, "⇒")
    .replace(/\\leftrightarrow/g, "↔")
    .replace(/\\textbf\{([^}]*)\}/g, "**$1**")
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replace(/\\mathrm\{([^}]*)\}/g, "$1")
    .replace(/<br\s*\/?>/gi, "\n");

  return { cleanText, warnings };
}
