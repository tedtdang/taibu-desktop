import { describe, expect, it } from "vitest";
import {
  BUILD_INFO,
  fingerprint,
  formatAppLabel,
  formatKnowledgeVersion,
  formatPrintFooter,
  formatPrintTimestamp,
} from "../buildInfo";

const CJK = /[぀-ヿ㐀-䶿一-鿿가-힯]/;

describe("buildInfo (PDF footer)", () => {
  it("injects real semver versions at build time", () => {
    for (const v of [BUILD_INFO.app, BUILD_INFO.iztro, BUILD_INFO.lunarJavascript]) {
      expect(v).toMatch(/^\d+\.\d+\.\d+/);
    }
    expect(BUILD_INFO.commit).toBeTruthy();
  });

  it("fingerprint is FNV-1a 32-bit over UTF-8 and stable", () => {
    expect(fingerprint("")).toBe("811c9dc5");
    expect(fingerprint("a")).toBe("e40c292c");
    expect(fingerprint("Tử Vi")).toBe(fingerprint("Tử Vi"));
    expect(fingerprint("Tử Vi")).not.toBe(fingerprint("Tu Vi"));
  });

  it("formats knowledge version with missing/empty sources", () => {
    expect(formatKnowledgeVersion({ builtin: "x", dynamic: "  " })).toContain("knowledge.md chưa tải");
    const full = formatKnowledgeVersion({ builtin: "x", dynamic: "abc", custom: "y" });
    expect(full).toContain(`knowledge.md ${fingerprint("abc")} (3 ký tự)`);
    expect(full).toContain(`tùy chỉnh ${fingerprint("y")}`);
  });

  it("builds a Vietnamese-only footer with a zero-padded timestamp", () => {
    const at = new Date(2026, 0, 5, 7, 3);
    expect(formatPrintTimestamp(at)).toBe("05/01/2026 07:03");
    const footer = formatPrintFooter(
      { app: "0.1.0", iztro: "2.6.5", lunarJavascript: "1.7.8" },
      { builtin: "lõi", dynamic: "md" },
      at
    );
    expect(footer).toBe(
      `Thái Bốc v0.1.0 | Engine: iztro 2.6.5, lunar-javascript 1.7.8 | Tri thức: lõi ${fingerprint(
        "lõi"
      )} · knowledge.md ${fingerprint("md")} (2 ký tự) · không có tùy chỉnh | In lúc 05/01/2026 07:03`
    );
    expect(CJK.test(footer)).toBe(false);
  });

  it("formatAppLabel includes commit except when missing or 'dev'", () => {
    expect(formatAppLabel({ app: "0.3.0", commit: "a203db7" })).toBe("0.3.0 · a203db7");
    expect(formatAppLabel({ app: "0.3.0" })).toBe("0.3.0");
    expect(formatAppLabel({ app: "0.3.0", commit: "dev" })).toBe("0.3.0");
  });

  it("formatPrintFooter includes commit when present", () => {
    const at = new Date(2026, 0, 5, 7, 3);
    const footer = formatPrintFooter(
      { app: "0.3.0", commit: "abc1234", iztro: "2.6.5", lunarJavascript: "1.7.8" },
      { builtin: "lõi", dynamic: "md" },
      at
    );
    expect(footer).toContain("v0.3.0 · abc1234");
  });
});
