export interface ChatBudgetMessage {
  role: "user" | "assistant";
  content: string;
}

export interface TrimChatHistoryOptions {
  maxChars?: number;
}

const DEFAULT_MAX_CHARS = 24_000;
export const TRIM_NOTICE_TEXT =
  "(Đã lược bớt các lượt hỏi đáp cũ để giữ độ dài ngữ cảnh.)";

/**
 * Giới hạn độ dài lịch sử chat gửi cho AI theo ngân sách ký tự.
 * Giữ nguyên câu hỏi cuối cùng, không cắt giữa chừng tin nhắn,
 * và không để mảng kết quả bắt đầu bằng tin nhắn assistant.
 */
export function trimChatHistory(
  messages: ChatBudgetMessage[],
  options?: TrimChatHistoryOptions
): ChatBudgetMessage[] {
  if (messages.length === 0) return [];

  const maxChars = options?.maxChars ?? DEFAULT_MAX_CHARS;
  const kept: ChatBudgetMessage[] = [];
  let totalChars = 0;

  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    const isLast = i === messages.length - 1;
    const nextTotal = totalChars + msg.content.length;

    if (!isLast && nextTotal > maxChars) {
      break;
    }

    kept.unshift(msg);
    totalChars = nextTotal;
  }

  while (kept.length > 0 && kept[0].role === "assistant") {
    kept.shift();
  }

  if (kept.length < messages.length) {
    return [{ role: "user", content: TRIM_NOTICE_TEXT }, ...kept];
  }

  return kept;
}
