import { describe, expect, it } from "vitest";
import { STAR_VI } from "../translations";
import { getStarElement, STAR_ELEMENT } from "../starElements";

describe("STAR_ELEMENT", () => {
  it("covers every star in STAR_VI", () => {
    const missing = Object.values(STAR_VI).filter((name) => !getStarElement(name));
    expect(missing).toEqual([]);
  });

  it("assigns traditional elements to the 14 major stars", () => {
    expect(STAR_ELEMENT["Tử Vi"]).toBe("Thổ");
    expect(STAR_ELEMENT["Thiên Cơ"]).toBe("Mộc");
    expect(STAR_ELEMENT["Thái Dương"]).toBe("Hỏa");
    expect(STAR_ELEMENT["Vũ Khúc"]).toBe("Kim");
    expect(STAR_ELEMENT["Thiên Đồng"]).toBe("Thủy");
    expect(STAR_ELEMENT["Liêm Trinh"]).toBe("Hỏa");
    expect(STAR_ELEMENT["Thiên Phủ"]).toBe("Thổ");
    expect(STAR_ELEMENT["Thái Âm"]).toBe("Thủy");
    expect(STAR_ELEMENT["Tham Lang"]).toBe("Mộc");
    expect(STAR_ELEMENT["Cự Môn"]).toBe("Thủy");
    expect(STAR_ELEMENT["Thiên Tướng"]).toBe("Thủy");
    expect(STAR_ELEMENT["Thiên Lương"]).toBe("Thổ");
    expect(STAR_ELEMENT["Thất Sát"]).toBe("Kim");
    expect(STAR_ELEMENT["Phá Quân"]).toBe("Thủy");
  });
});
