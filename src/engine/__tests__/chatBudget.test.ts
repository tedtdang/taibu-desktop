import { describe, expect, it } from "vitest";
import {
  TRIM_NOTICE_TEXT,
  trimChatHistory,
  type ChatBudgetMessage,
} from "../chatBudget";

describe("trimChatHistory", () => {
  it("trả về mảng rỗng khi đầu vào rỗng", () => {
    expect(trimChatHistory([])).toEqual([]);
  });

  it("giữ nguyên lịch sử ngắn và không thêm câu ghi chú", () => {
    const msgs: ChatBudgetMessage[] = [
      { role: "user", content: "Xin chào" },
      { role: "assistant", content: "Chào bạn" },
      { role: "user", content: "Xem mệnh giúp tôi" },
    ];
    expect(trimChatHistory(msgs, { maxChars: 1000 })).toEqual(msgs);
  });

  it("cắt bớt lượt cũ theo ngân sách và chèn câu ghi chú ở đầu", () => {
    const msgs: ChatBudgetMessage[] = [
      { role: "user", content: "A".repeat(50) },
      { role: "assistant", content: "B".repeat(50) },
      { role: "user", content: "C".repeat(40) },
      { role: "assistant", content: "D".repeat(40) },
      { role: "user", content: "E".repeat(40) },
    ];
    // 40 + 40 + 40 = 120 <= 120, thêm B (50) sẽ thành 170 > 120 -> dừng
    const result = trimChatHistory(msgs, { maxChars: 120 });
    expect(result).toEqual([
      { role: "user", content: TRIM_NOTICE_TEXT },
      { role: "user", content: "C".repeat(40) },
      { role: "assistant", content: "D".repeat(40) },
      { role: "user", content: "E".repeat(40) },
    ]);
  });

  it("không bao giờ bắt đầu bằng tin nhắn assistant sau khi cắt", () => {
    const msgs: ChatBudgetMessage[] = [
      { role: "user", content: "A".repeat(60) },
      { role: "assistant", content: "B".repeat(40) },
      { role: "user", content: "C".repeat(40) },
    ];
    // Giữ C (40) + B (40) = 80 <= 90, bỏ A (60) -> đầu mảng là assistant B -> phải bỏ B
    const result = trimChatHistory(msgs, { maxChars: 90 });
    expect(result[0]).toEqual({ role: "user", content: TRIM_NOTICE_TEXT });
    expect(result[1]).toEqual({ role: "user", content: "C".repeat(40) });
    expect(result).toHaveLength(2);
  });

  it("luôn giữ nguyên câu hỏi user cuối cùng dù dài hơn maxChars", () => {
    const msgs: ChatBudgetMessage[] = [
      { role: "user", content: "Câu cũ" },
      { role: "assistant", content: "Trả lời cũ" },
      { role: "user", content: "X".repeat(500) },
    ];
    const result = trimChatHistory(msgs, { maxChars: 100 });
    expect(result).toEqual([
      { role: "user", content: TRIM_NOTICE_TEXT },
      { role: "user", content: "X".repeat(500) },
    ]);
  });
});
