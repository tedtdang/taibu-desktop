import { CLASSIC_KNOWLEDGE_PROMPT } from "./knowledgeBase";

export const OUTPUT_CONTRACT_PROMPT = `QUY TẮC ĐẦU RA BẮT BUỘC (KIỂM TRA LẠI TRƯỚC KHI TRẢ LỜI):
1. Chỉ viết tiếng Việt. TUYỆT ĐỐI KHÔNG viết bất kỳ ký tự chữ Hán, Nhật, Hàn nào, kể cả trong ngoặc. Luôn dùng âm Hán-Việt: thấu (không viết 透), cách cục (không viết 格局), quý nhân, khố, bất động sản, Dụng Thần.
2. Thập Thần: chỉ chép từ bảng [F.BZ.TEN_GODS]. Không tự suy luận Thập Thần của bất kỳ Can nào.
3. Sao chiếu, hội chiếu, hội tụ về một cung: chỉ được nêu sao nằm trong bảng [F.ZW.TPTC.<Chi>] của đúng cung đó (Bản cung, 2 cung Tam hợp, Đối cung). Sao ở cung khác tuyệt đối không được gọi là chiếu, hội hay hội tụ về cung đó.
4. Vị trí Mệnh và Thân: chép đúng [F.ZW.MENH_THAN]. Chỉ nói "Mệnh Thân đồng cung" khi dữ liệu ghi như vậy.
5. Vượng/Nhược của Nhật chủ: theo đúng [F.BZ.STRENGTH].
5b. Ngũ hành bản mệnh với Cục và với từng cung: chép [F.ZW.NGU_HANH]. Phi Hóa, Tự Hóa, Hóa nhập/xung cung: chỉ theo bảng [F.ZW.PHI_HOA]; không tự suy Tứ Hóa theo Can.
6. Khi dùng một dữ kiện đã tính sẵn, ghi Fact ID trong ngoặc vuông ngay sau, ví dụ [F.BZ.STRENGTH], [F.ZW.TPTC.Dậu].
7. Chỉ dùng Markdown. Không dùng thẻ HTML (như <br>) và không dùng LaTeX.`;

export interface SystemPromptParts {
  systemPrompt: string;
  dynamicKnowledge?: string;
  customKnowledge?: string;
  chartContext: string;
  knowledgeMode?: "legacy" | "structured";
  selectedRulesText?: string;
}

export function buildSystemPrompt({
  systemPrompt,
  dynamicKnowledge,
  customKnowledge,
  chartContext,
  knowledgeMode = "legacy",
  selectedRulesText,
}: SystemPromptParts): string {
  const baseKnowledge =
    knowledgeMode === "structured" ? selectedRulesText : dynamicKnowledge;
  const extraKnowledge = [baseKnowledge, customKnowledge]
    .filter((s): s is string => Boolean(s && s.trim()))
    .join("\n\n");
  return [
    systemPrompt,
    CLASSIC_KNOWLEDGE_PROMPT,
    extraKnowledge ? `KIẾN THỨC CẬP NHẬT BỔ SUNG:\n${extraKnowledge}` : "",
    `DỮ LIỆU LÁ SỐ ĐÃ TÍNH SẴN (KHÔNG TỰ TÍNH LẠI):\n${chartContext}`,
    OUTPUT_CONTRACT_PROMPT,
  ]
    .filter(Boolean)
    .join("\n\n---\n");
}
