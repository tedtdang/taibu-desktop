export const STEMS_VI = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"] as const;

const TEN_GOD_PAIRS = [
  ["Tỷ Kiên", "Kiếp Tài"],
  ["Thực Thần", "Thương Quan"],
  ["Thiên Tài", "Chính Tài"],
  ["Thất Sát", "Chính Quan"],
  ["Thiên Ấn", "Chính Ấn"],
] as const;

export const TEN_GOD_NAMES: string[] = TEN_GOD_PAIRS.flat();

export function tenGodOf(dayMaster: string, stem: string): string | undefined {
  const dm = STEMS_VI.indexOf(dayMaster as (typeof STEMS_VI)[number]);
  const st = STEMS_VI.indexOf(stem as (typeof STEMS_VI)[number]);
  if (dm < 0 || st < 0) return undefined;
  const rel = (Math.floor(st / 2) - Math.floor(dm / 2) + 5) % 5;
  return TEN_GOD_PAIRS[rel][dm % 2 === st % 2 ? 0 : 1];
}
