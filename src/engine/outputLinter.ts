import { sanitizeHanViet } from "./hanVietSanitizer";

export interface OutputLintResult {
  cleanText: string;
  warnings: string[];
  removedChars: string[];
}


export function lintAiOutput(text: string): OutputLintResult {
  const warnings: string[] = [];

  if (/\$[^$]*\\(?:rightarrow|to|Rightarrow|leftrightarrow|textbf|text)[^$]*\$/.test(text)) {
    warnings.push("Đầu ra chứa LaTeX thô (đã tự động chuyển sang Unicode).");
  }

  const { text: sanitized, replaced, removed } = sanitizeHanViet(text);
  if (replaced > 0) {
    warnings.push(`Đã chuyển ${replaced} cụm chữ Hán sang Hán-Việt.`);
  }
  if (removed.length > 0) {
    warnings.push(`Đã lược bỏ ${removed.length} ký tự Hán/Nhật/Hàn không chuyển được: ${[...new Set(removed)].join(" ")}`);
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

  return { cleanText, warnings, removedChars: removed };
}
