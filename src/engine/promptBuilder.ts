import { CLASSIC_KNOWLEDGE_PROMPT } from "./knowledgeBase";

export interface SystemPromptParts {
  systemPrompt: string;
  dynamicKnowledge?: string;
  customKnowledge?: string;
  chartContext: string;
}

export function buildSystemPrompt({
  systemPrompt,
  dynamicKnowledge,
  customKnowledge,
  chartContext,
}: SystemPromptParts): string {
  const extraKnowledge = [dynamicKnowledge, customKnowledge]
    .filter((s): s is string => Boolean(s && s.trim()))
    .join("\n\n");
  return [
    systemPrompt,
    CLASSIC_KNOWLEDGE_PROMPT,
    extraKnowledge ? `KIẾN THỨC CẬP NHẬT BỔ SUNG:\n${extraKnowledge}` : "",
    `DỮ LIỆU LÁ SỐ ĐÃ TÍNH SẴN (KHÔNG TỰ TÍNH LẠI):\n${chartContext}`,
  ]
    .filter(Boolean)
    .join("\n\n---\n");
}
