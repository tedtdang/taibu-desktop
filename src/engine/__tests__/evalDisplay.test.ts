import { describe, expect, it } from "vitest";
import type { AiEvalFinding } from "../aiOutputEval";
import { selectDisplayFindings } from "../evalDisplay";

describe("selectDisplayFindings", () => {
  it("returns empty array for undefined or empty findings", () => {
    expect(selectDisplayFindings(undefined)).toEqual([]);
    expect(selectDisplayFindings([])).toEqual([]);
  });

  it("keeps error findings and NO_FACT_CITATION warning, filters other warnings", () => {
    const input: AiEvalFinding[] = [
      { code: "WRONG_PILLAR", severity: "error", message: "Sai trụ ngày" },
      { code: "NO_FACT_CITATION", severity: "warning", message: "Chưa trích dẫn Fact ID" },
      { code: "MISSING_SECTION", severity: "warning", message: "Thiếu mục" },
      { code: "TPTC_VIOLATION", severity: "error", message: "Sai TPTC" },
    ];

    const result = selectDisplayFindings(input);
    expect(result).toHaveLength(3);
    expect(result.map((f) => f.code)).toEqual([
      "WRONG_PILLAR",
      "NO_FACT_CITATION",
      "TPTC_VIOLATION",
    ]);
  });
});
