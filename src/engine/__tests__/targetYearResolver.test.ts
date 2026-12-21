import { describe, expect, it } from "vitest";
import { resolvePromptTargetYear } from "../targetYearResolver";

describe("resolvePromptTargetYear", () => {
  it("resolves 'năm sau (đinh mùi)' from 2026 to 2027", () => {
    expect(
      resolvePromptTargetYear(
        "năm sau (đinh mùi) có liên quan tới sự việc gì, động vào cung gì, diễn biến và kết quả ra sao?",
        2026
      )
    ).toBe(2027);
  });

  it("resolves relative phrases without Gan-Zhi", () => {
    expect(resolvePromptTargetYear("Vận hạn năm sau thế nào?", 2026)).toBe(2027);
    expect(resolvePromptTargetYear("Sang năm tài lộc ra sao?", 2026)).toBe(2027);
    expect(resolvePromptTargetYear("Vận hạn năm nay thế nào?", 2026)).toBe(2026);
    expect(resolvePromptTargetYear("Năm ngoái có biến cố gì?", 2026)).toBe(2025);
  });

  it("resolves explicit 4-digit years", () => {
    expect(resolvePromptTargetYear("Xem vận hạn năm 2028", 2026)).toBe(2028);
    expect(resolvePromptTargetYear("Tôi sinh 1987, xem lưu niên 2027", 2026)).toBe(2027);
  });

  it("resolves Gan-Zhi pairs including Tị/Tỵ and Qúy/Quý variants", () => {
    expect(resolvePromptTargetYear("Năm Mậu Thân công việc ra sao?", 2026)).toBe(2028);
    expect(resolvePromptTargetYear("Năm Ất Tị có gì đáng chú ý?", 2026)).toBe(2025);
    expect(resolvePromptTargetYear("Năm Bính Ngọ có thuận lợi không?", 2026)).toBe(2026);
  });

  it("returns undefined when no year is mentioned", () => {
    expect(resolvePromptTargetYear("Tổng quan mệnh cục & tính cách", 2026)).toBeUndefined();
  });
});
