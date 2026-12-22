export interface BuildInfo {
  app: string;
  commit?: string;
  iztro: string;
  lunarJavascript: string;
}

export interface KnowledgeSources {
  builtin: string;
  dynamic: string;
  custom?: string;
}

export const BUILD_INFO: BuildInfo = {
  app: __APP_VERSION__,
  commit: __APP_COMMIT__,
  iztro: __IZTRO_VERSION__,
  lunarJavascript: __LUNAR_JS_VERSION__,
};

export function formatAppLabel(info: Pick<BuildInfo, "app" | "commit">): string {
  return info.commit && info.commit !== "dev" ? `${info.app} · ${info.commit}` : info.app;
}

const encoder = new TextEncoder();

export function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (const byte of encoder.encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

const pad2 = (n: number) => String(n).padStart(2, "0");

export function formatPrintTimestamp(date: Date): string {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()} ${pad2(
    date.getHours()
  )}:${pad2(date.getMinutes())}`;
}

export function formatKnowledgeVersion({ builtin, dynamic, custom }: KnowledgeSources): string {
  const dyn = dynamic.trim();
  const cus = custom?.trim() ?? "";
  return [
    `lõi ${fingerprint(builtin)}`,
    dyn ? `knowledge.md ${fingerprint(dyn)} (${dyn.length.toLocaleString("vi-VN")} ký tự)` : "knowledge.md chưa tải",
    cus ? `tùy chỉnh ${fingerprint(cus)}` : "không có tùy chỉnh",
  ].join(" · ");
}

export function formatPrintFooter(info: BuildInfo, knowledge: KnowledgeSources, printedAt: Date): string {
  return [
    `Thái Bốc v${formatAppLabel(info)}`,
    `Engine: iztro ${info.iztro}, lunar-javascript ${info.lunarJavascript}`,
    `Tri thức: ${formatKnowledgeVersion(knowledge)}`,
    `In lúc ${formatPrintTimestamp(printedAt)}`,
  ].join(" | ");
}
