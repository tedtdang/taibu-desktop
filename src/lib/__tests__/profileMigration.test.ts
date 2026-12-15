import { describe, expect, it } from "vitest";
import type { Profile } from "../../types/chart";
import { migrateProfile } from "../profileMigration";

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: "p1",
    name: "Test",
    birth: {
      year: 1990,
      month: 1,
      day: 1,
      hour: 12,
      minute: 0,
      gender: "male",
      isLunar: false,
      isLeapMonth: false,
    },
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("migrateProfile", () => {
  it("chuyển note chỉ có GMT+7 sang gmt và xóa note", () => {
    const res = migrateProfile(makeProfile({ note: "GMT+7" }));
    expect(res.gmt).toBe("GMT+7");
    expect(res.note).toBeUndefined();
    expect("note" in res).toBe(false);
  });

  it("tách GMT-5 khỏi 'GMT-5 sinh ở Texas' và giữ phần ghi chú còn lại", () => {
    const res = migrateProfile(makeProfile({ note: "GMT-5 sinh ở Texas" }));
    expect(res.gmt).toBe("GMT-5");
    expect(res.note).toBe("sinh ở Texas");
  });

  it("giữ nguyên khi note không có GMT", () => {
    const p = makeProfile({ note: "Sinh tại Hà Nội" });
    expect(migrateProfile(p)).toEqual(p);
  });

  it("không đụng note khi đã có gmt", () => {
    const p = makeProfile({ gmt: "GMT+8", note: "GMT+7 ghi chú cũ" });
    expect(migrateProfile(p)).toEqual(p);
  });

  it("giữ nguyên khi note có nhiều mã GMT khác nhau", () => {
    const p = makeProfile({ note: "GMT+7 hoặc GMT+8" });
    expect(migrateProfile(p)).toEqual(p);
  });

  it("chấp nhận các mốc biên hợp lệ GMT+0, GMT+14, GMT-12", () => {
    expect(migrateProfile(makeProfile({ note: "GMT+0" })).gmt).toBe("GMT+0");
    expect(migrateProfile(makeProfile({ note: "GMT+14" })).gmt).toBe("GMT+14");
    expect(migrateProfile(makeProfile({ note: "GMT-12" })).gmt).toBe("GMT-12");
  });

  it("không di trú mã không hợp lệ như GMT+15", () => {
    const p = makeProfile({ note: "GMT+15" });
    expect(migrateProfile(p)).toEqual(p);
  });
});
