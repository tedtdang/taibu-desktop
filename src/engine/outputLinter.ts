export interface OutputLintResult {
  cleanText: string;
  warnings: string[];
}

export function lintAiOutput(text: string): OutputLintResult {
  const warnings: string[] = [];

  if (/\$[^$]*\\(?:rightarrow|to|Rightarrow|leftrightarrow|textbf|text)[^$]*\$/.test(text)) {
    warnings.push("Đầu ra chứa LaTeX thô (đã tự động chuyển sang Unicode).");
  }
  if (/[\u4e00-\u9fff]/.test(text)) {
    warnings.push("Đầu ra có chứa ký tự chữ Hán.");
  }

  const cleanText = text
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
