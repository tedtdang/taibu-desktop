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

export const LAYPERSON_STYLE_PROMPT = `CHẾ ĐỘ NGƯỜI ĐỌC KHÔNG CÓ KIẾN THỨC TỬ VI, BÁT TỰ:
- Viết cho người chưa biết gì về Tử Vi và Bát Tự. Câu ngắn, giọng gần gũi, có ví dụ đời sống.
- Không dùng thuật ngữ trần. Khi buộc phải nêu một thuật ngữ (Nhật chủ, Dụng Thần, Thập Thần, tên sao, tên cung), nêu lần đầu kèm một câu giải thích ngắn bằng lời thường; các lần sau chỉ dùng cách gọi đã giải thích.
- Ưu tiên nói về con người và đời sống: tính cách, thế mạnh, điểm cần chú ý, lời khuyên cụ thể. Không liệt kê dài dòng các sao.
- Không đưa ra khẳng định tuyệt đối hay dọa dẫm; nói theo xu hướng và khả năng.
- Vẫn bám đúng dữ kiện đã tính, vẫn tuân thủ mọi quy tắc đầu ra bắt buộc bên dưới, và vẫn ghi Fact ID trong ngoặc vuông sau mỗi dữ kiện (ứng dụng sẽ tự ẩn khi hiển thị).`;

export interface SystemPromptParts {
  systemPrompt: string;
  dynamicKnowledge?: string;
  customKnowledge?: string;
  chartContext: string;
  knowledgeMode?: "legacy" | "structured";
  selectedRulesText?: string;
  audience?: "expert" | "layperson";
}

export function buildSystemPrompt({
  systemPrompt,
  dynamicKnowledge,
  customKnowledge,
  chartContext,
  knowledgeMode = "legacy",
  selectedRulesText,
  audience = "expert",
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
    audience === "layperson" ? LAYPERSON_STYLE_PROMPT : "",
    OUTPUT_CONTRACT_PROMPT,
  ]
    .filter(Boolean)
    .join("\n\n---\n");
}
