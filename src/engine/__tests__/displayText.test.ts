import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, migrateSettings } from "../../lib/tauriApi";
import { stripFactIds } from "../displayText";

describe("stripFactIds", () => {
  it("xóa Fact ID trước dấu chấm câu mà không để lại khoảng trắng", () => {
    expect(stripFactIds("Nhật chủ Nhược [F.BZ.STRENGTH].")).toBe(
      "Nhật chủ Nhược."
    );
    expect(stripFactIds("Mệnh có Tử Vi [F.ZW.TPTC.Ngọ], rất vững")).toBe(
      "Mệnh có Tử Vi, rất vững"
    );
  });

  it("xóa nhiều Fact ID liền nhau", () => {
    expect(
      stripFactIds("Tứ Trụ [F.BZ.PILLARS] [F.BZ.STRENGTH] [F.ZW.MENH_THAN].")
    ).toBe("Tứ Trụ.");
  });

  it("giữ nguyên văn bản không có Fact ID và không xóa ngoặc vuông khác", () => {
    expect(stripFactIds("Văn bản bình thường.")).toBe("Văn bản bình thường.");
    expect(stripFactIds("[Nam Phái] Tham Lang[Lộc] tọa Mệnh.")).toBe(
      "[Nam Phái] Tham Lang[Lộc] tọa Mệnh."
    );
  });
});

describe("DEFAULT_SETTINGS.audience", () => {
  it("mặc định là 'expert' và giữ 'expert' khi gộp cài đặt cũ", () => {
    expect(DEFAULT_SETTINGS.audience).toBe("expert");
    const { audience: _, ...legacySettings } = DEFAULT_SETTINGS;
    const migrated = migrateSettings(legacySettings);
    expect(migrated.audience).toBe("expert");
  });
});
