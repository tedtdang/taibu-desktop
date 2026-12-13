import { describe, expect, it } from "vitest";
import { describeRelation, elementRelation } from "../elements";

describe("elementRelation (Ngũ hành sinh khắc)", () => {
  it.each([
    ["Mộc", "Hỏa", "sinh"],
    ["Hỏa", "Thổ", "sinh"],
    ["Thủy", "Mộc", "sinh"],
    ["Hỏa", "Mộc", "được sinh"],
    ["Mộc", "Thổ", "khắc"],
    ["Thủy", "Hỏa", "khắc"],
    ["Kim", "Mộc", "khắc"],
    ["Hỏa", "Thủy", "bị khắc"],
    ["Thổ", "Thổ", "đồng hành"],
  ] as const)("%s → %s: %s", (a, b, rel) => {
    expect(elementRelation(a, b)).toBe(rel);
  });

  it("describes from both sides", () => {
    expect(describeRelation("Bản mệnh", "Hỏa", "cung Mệnh", "Thủy")).toBe("cung Mệnh (Thủy) khắc Bản mệnh (Hỏa)");
    expect(describeRelation("Bản mệnh", "Hỏa", "cung Quan Lộc", "Thổ")).toBe("Bản mệnh (Hỏa) sinh cung Quan Lộc (Thổ)");
  });
});
