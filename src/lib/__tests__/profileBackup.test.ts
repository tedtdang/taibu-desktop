import { afterEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "../../types/chart";
import * as profileMigration from "../profileMigration";
import {
  BACKUP_VERSION,
  exportProfilesToJson,
  findDuplicateIndices,
  MAX_BACKUP_BYTES,
  MAX_META_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_PROFILES_PER_BACKUP,
  mergeImportedProfiles,
  parseProfileBackup,
} from "../profileBackup";

const sampleProfiles: Profile[] = [
  {
    id: "p1",
    name: "Nguyễn Văn A",
    birth: {
      year: 1990,
      month: 5,
      day: 15,
      hour: 10,
      minute: 30,
      gender: "male",
      isLunar: false,
      isLeapMonth: false,
    },
    gmt: "GMT+7",
    note: "Hà Nội",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

describe("profileBackup", () => {
  it("xuất rồi nhập lại cho ra hồ sơ y hệt (round trip)", () => {
    const fixedDate = new Date("2026-12-15T12:00:00.000Z");
    const json = exportProfilesToJson(sampleProfiles, fixedDate);
    const parsed = parseProfileBackup(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.version).toBe(BACKUP_VERSION);
      expect(parsed.data.exportedAt).toBe("2026-12-15T12:00:00.000Z");
      expect(parsed.data.profiles).toEqual(sampleProfiles);
    }
  });

  it("file xuất không chứa khóa API", () => {
    const json = exportProfilesToJson(sampleProfiles);
    expect(json).not.toContain("apiKey");
    expect(json).not.toContain("GEMINI_API_KEY");
    expect(json).not.toContain("OPENROUTER_API_KEY");
  });

  it("báo lỗi khi JSON hỏng", () => {
    const res = parseProfileBackup("{bad json");
    expect(res.ok).toBe(false);
  });

  it("báo lỗi khi thiếu trường bắt buộc", () => {
    const res = parseProfileBackup(
      JSON.stringify({ version: 1, exportedAt: "2026-12-15T00:00:00Z", profiles: [{ id: "1", name: "Thiếu birth" }] })
    );
    expect(res.ok).toBe(false);
  });

  it("báo lỗi khi sai kiểu dữ liệu hoặc vượt độ dài name/note", () => {
    const badType = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [{ ...sampleProfiles[0], note: 123 }],
      })
    );
    expect(badType.ok).toBe(false);

    const longName = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [{ ...sampleProfiles[0], name: "A".repeat(MAX_NAME_LENGTH + 1) }],
      })
    );
    expect(longName.ok).toBe(false);

    const longNote = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [{ ...sampleProfiles[0], note: "B".repeat(MAX_NOTE_LENGTH + 1) }],
      })
    );
    expect(longNote.ok).toBe(false);
  });

  it("báo lỗi khi version lạ", () => {
    const res = parseProfileBackup(
      JSON.stringify({ version: 99, exportedAt: "2026-12-15T00:00:00Z", profiles: [] })
    );
    expect(res.ok).toBe(false);
  });

  it("loại bỏ trường thừa apiKey khi nhập", () => {
    const raw = JSON.stringify({
      version: 1,
      exportedAt: "2026-12-15T00:00:00Z",
      profiles: [{ ...sampleProfiles[0], apiKey: "secret-leaked-key" }],
    });
    const res = parseProfileBackup(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect("apiKey" in res.data.profiles[0]).toBe(false);
    }
  });

  it("chế độ Giữ cả hai sinh id mới và không trùng id hiện có", () => {
    const dupes = findDuplicateIndices(sampleProfiles, sampleProfiles);
    expect(dupes.size).toBe(1);

    const kept = mergeImportedProfiles(sampleProfiles, sampleProfiles, "keep-both");
    expect(kept.added).toBe(1);
    expect(kept.merged).toHaveLength(2);
    expect(kept.merged[1].id).not.toBe(sampleProfiles[0].id);
    expect(kept.merged[1].name).toBe("Nguyễn Văn A (bản sao)");
  });

  it("báo lỗi khi file vượt giới hạn kích thước 2 MB", () => {
    const oversized = "x".repeat(MAX_BACKUP_BYTES + 1);
    const res = parseProfileBackup(oversized);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("2 MB");
    }
  });

  it("nhập lỗi giữa chừng (hồ sơ thứ 2 hỏng) thì từ chối toàn bộ, không ghi gì", () => {
    const raw = JSON.stringify({
      version: 1,
      exportedAt: "2026-12-15T00:00:00Z",
      profiles: [sampleProfiles[0], { id: "p2", name: "Hồ sơ lỗi" }],
    });
    const res = parseProfileBackup(raw);
    expect(res.ok).toBe(false);
  });

  it("báo lỗi khi birth ngoài khoảng hợp lệ", () => {
    const badMonth = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [{ ...sampleProfiles[0], birth: { ...sampleProfiles[0].birth, month: 13 } }],
      })
    );
    expect(badMonth.ok).toBe(false);

    const badHour = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [{ ...sampleProfiles[0], birth: { ...sampleProfiles[0].birth, hour: 24 } }],
      })
    );
    expect(badHour.ok).toBe(false);
  });

  it("báo lỗi khi vượt số lượng hồ sơ tối đa (500)", () => {
    const tooMany = Array.from({ length: MAX_PROFILES_PER_BACKUP + 1 }, (_, i) => ({
      ...sampleProfiles[0],
      id: `p-${i}`,
    }));
    const res = parseProfileBackup(
      JSON.stringify({ version: 1, exportedAt: "2026-12-15T00:00:00Z", profiles: tooMany })
    );
    expect(res.ok).toBe(false);
  });

  it("báo lỗi khi có id trùng trong cùng file nhập", () => {
    const res = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [sampleProfiles[0], { ...sampleProfiles[0], name: "Trùng ID" }],
      })
    );
    expect(res.ok).toBe(false);
  });

  it("chế độ Ghi đè cập nhật hồ sơ trùng và giữ id cũ", () => {
    const updatedInput = [{ ...sampleProfiles[0], note: "Sài Gòn" }];
    const res = mergeImportedProfiles(sampleProfiles, updatedInput, "overwrite");
    expect(res.updated).toBe(1);
    expect(res.merged).toHaveLength(1);
    expect(res.merged[0].note).toBe("Sài Gòn");
  });

  it("chế độ Bỏ qua trùng giữ nguyên hồ sơ hiện có", () => {
    const updatedInput = [{ ...sampleProfiles[0], note: "Sài Gòn" }];
    const res = mergeImportedProfiles(sampleProfiles, updatedInput, "skip");
    expect(res.skipped).toBe(1);
    expect(res.merged).toHaveLength(1);
    expect(res.merged[0].note).toBe("Hà Nội");
  });

  it("chấp nhận mảng profiles rỗng hợp lệ", () => {
    const res = parseProfileBackup(
      JSON.stringify({ version: 1, exportedAt: "2026-12-15T00:00:00Z", profiles: [] })
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.profiles).toEqual([]);
    }
  });

  it("Giữ cả hai với tên 100 ký tự vẫn không vượt MAX_NAME_LENGTH và round trip được", () => {
    const longProfile: Profile = { ...sampleProfiles[0], name: "A".repeat(MAX_NAME_LENGTH) };
    const kept = mergeImportedProfiles([longProfile], [longProfile], "keep-both");
    expect(kept.merged).toHaveLength(2);
    expect(kept.merged[1].name.length).toBeLessThanOrEqual(MAX_NAME_LENGTH);
    expect(kept.merged[1].name.endsWith(" (bản sao)")).toBe(true);
    const roundTrip = parseProfileBackup(exportProfilesToJson(kept.merged));
    expect(roundTrip.ok).toBe(true);
  });

  it("loại bỏ trường thừa bên trong birth khi nhập", () => {
    const raw = JSON.stringify({
      version: 1,
      exportedAt: "2026-12-15T00:00:00Z",
      profiles: [
        {
          ...sampleProfiles[0],
          birth: { ...sampleProfiles[0].birth, extraField: "leak" },
        },
      ],
    });
    const res = parseProfileBackup(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect("extraField" in (res.data.profiles[0].birth as unknown as Record<string, unknown>)).toBe(false);
    }
  });

  it("bọc lỗi migrateProfile và trả về { ok: false, error } tiếng Việt", () => {
    vi.spyOn(profileMigration, "migrateProfile").mockImplementationOnce(() => {
      throw new Error("boom");
    });
    const raw = exportProfilesToJson(sampleProfiles);
    const res = parseProfileBackup(raw);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain("chuẩn hóa");
    }
  });

  it("phát hiện tổng số hồ sơ sau merge vượt quá 500", () => {
    const existing = Array.from({ length: 400 }, (_, i) => ({
      ...sampleProfiles[0],
      id: `ex-${i}`,
      name: `Ex ${i}`,
    }));
    const imported = Array.from({ length: 101 }, (_, i) => ({
      ...sampleProfiles[0],
      id: `im-${i}`,
      name: `Im ${i}`,
    }));
    const { merged } = mergeImportedProfiles(existing, imported, "skip");
    expect(merged.length).toBeGreaterThan(MAX_PROFILES_PER_BACKUP);
  });

  it("từ chối ngày dương lịch 31/02", () => {
    const res = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [{ ...sampleProfiles[0], birth: { ...sampleProfiles[0].birth, year: 2020, month: 2, day: 31 } }],
      })
    );
    expect(res.ok).toBe(false);
  });

  it("từ chối ngày 29/02 năm không nhuận (2019)", () => {
    const res = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [{ ...sampleProfiles[0], birth: { ...sampleProfiles[0].birth, year: 2019, month: 2, day: 29 } }],
      })
    );
    expect(res.ok).toBe(false);
  });

  it("chấp nhận ngày 29/02 năm nhuận (2020)", () => {
    const res = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [{ ...sampleProfiles[0], birth: { ...sampleProfiles[0].birth, year: 2020, month: 2, day: 29 } }],
      })
    );
    expect(res.ok).toBe(true);
  });

  it("từ chối âm lịch ngày 31", () => {
    const res = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [{ ...sampleProfiles[0], birth: { ...sampleProfiles[0].birth, isLunar: true, day: 31 } }],
      })
    );
    expect(res.ok).toBe(false);
  });

  it("từ chối isLeapMonth=true khi isLunar=false", () => {
    const res = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [{ ...sampleProfiles[0], birth: { ...sampleProfiles[0].birth, isLunar: false, isLeapMonth: true } }],
      })
    );
    expect(res.ok).toBe(false);
  });

  it("từ chối name toàn khoảng trắng dài", () => {
    const res = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [{ ...sampleProfiles[0], name: "   ".repeat(50) }],
      })
    );
    expect(res.ok).toBe(false);
  });

  it("từ chối id vượt quá MAX_META_LENGTH", () => {
    const res = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [{ ...sampleProfiles[0], id: "x".repeat(MAX_META_LENGTH + 1) }],
      })
    );
    expect(res.ok).toBe(false);
  });

  it("từ chối gmt quá dài", () => {
    const res = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [{ ...sampleProfiles[0], gmt: "GMT+7" + " ".repeat(MAX_META_LENGTH) }],
      })
    );
    expect(res.ok).toBe(false);
  });

  it("từ chối gmt sai định dạng", () => {
    for (const badGmt of ["UTC+7", "GMT+15", "GMT-13", "GMT+7.5"]) {
      const res = parseProfileBackup(
        JSON.stringify({
          version: 1,
          exportedAt: "2026-12-15T00:00:00Z",
          profiles: [{ ...sampleProfiles[0], gmt: badGmt }],
        })
      );
      expect(res.ok).toBe(false);
    }
  });

  it("từ chối createdAt không phải ngày hợp lệ", () => {
    const res = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z",
        profiles: [{ ...sampleProfiles[0], createdAt: "not-a-date" }],
      })
    );
    expect(res.ok).toBe(false);
  });

  it("từ chối exportedAt không phải ngày hợp lệ", () => {
    const res = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "not-a-date",
        profiles: [sampleProfiles[0]],
      })
    );
    expect(res.ok).toBe(false);
  });

  it("từ chối exportedAt quá dài", () => {
    const res = parseProfileBackup(
      JSON.stringify({
        version: 1,
        exportedAt: "2026-12-15T00:00:00Z" + " ".repeat(MAX_META_LENGTH),
        profiles: [sampleProfiles[0]],
      })
    );
    expect(res.ok).toBe(false);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});
