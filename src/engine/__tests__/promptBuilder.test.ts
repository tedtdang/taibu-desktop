import { describe, expect, it } from "vitest";
import { CLASSIC_KNOWLEDGE_PROMPT } from "../knowledgeBase";
import {
  buildSystemPrompt,
  LAYPERSON_STYLE_PROMPT,
  OUTPUT_CONTRACT_PROMPT,
} from "../promptBuilder";

describe("buildSystemPrompt", () => {
  const baseParts = {
    systemPrompt: "Bạn là chuyên gia.",
    dynamicKnowledge: "Kiến thức bổ sung.",
    customKnowledge: "Ghi chú riêng.",
    chartContext: "Dữ liệu lá số.",
  };

  it("audience 'expert' và không truyền audience cho ra chuỗi y hệt nhau và khớp mảng cũ", () => {
    const legacyExpected = [
      baseParts.systemPrompt,
      CLASSIC_KNOWLEDGE_PROMPT,
      `KIẾN THỨC CẬP NHẬT BỔ SUNG:\n${baseParts.dynamicKnowledge}\n\n${baseParts.customKnowledge}`,
      `DỮ LIỆU LÁ SỐ ĐÃ TÍNH SẴN (KHÔNG TỰ TÍNH LẠI):\n${baseParts.chartContext}`,
      OUTPUT_CONTRACT_PROMPT,
    ].join("\n\n---\n");

    const omitted = buildSystemPrompt(baseParts);
    const explicitExpert = buildSystemPrompt({ ...baseParts, audience: "expert" });

    expect(omitted).toBe(legacyExpected);
    expect(explicitExpert).toBe(omitted);
  });

  it("audience 'layperson' chèn LAYPERSON_STYLE_PROMPT ngay trước OUTPUT_CONTRACT_PROMPT", () => {
    const res = buildSystemPrompt({ ...baseParts, audience: "layperson" });
    const styleIdx = res.indexOf(LAYPERSON_STYLE_PROMPT);
    const contractIdx = res.indexOf(OUTPUT_CONTRACT_PROMPT);

    expect(styleIdx).toBeGreaterThan(-1);
    expect(contractIdx).toBeGreaterThan(styleIdx);
    expect(res.endsWith(OUTPUT_CONTRACT_PROMPT)).toBe(true);
  });
});
