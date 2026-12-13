import type { ZiweiChart, ZiweiPalace, ZiweiStar } from "../types/chart";
import type { ChartFacts } from "./chartFacts";

export const PALACE_NAMES = [
  "Mệnh",
  "Huynh Đệ",
  "Phu Thê",
  "Tử Tức",
  "Tài Bạch",
  "Tật Ách",
  "Thiên Di",
  "Nô Bộc",
  "Quan Lộc",
  "Điền Trạch",
  "Phúc Đức",
  "Phụ Mẫu",
] as const;

const LUC_CAT = ["Tả Phụ", "Hữu Bật", "Văn Xương", "Văn Khúc", "Thiên Khôi", "Thiên Việt"];
const LUC_SAT = ["Kình Dương", "Đà La", "Hỏa Tinh", "Linh Tinh", "Địa Không", "Địa Kiếp"];
const LOC_MA = ["Lộc Tồn", "Thiên Mã"];

const starText = (s: ZiweiStar) =>
  `${s.name}${s.brightness ? ` (${s.brightness})` : ""}${s.mutagen ? ` Hóa ${s.mutagen}` : ""}`;
const list = (items: string[]) => (items.length ? items.join(", ") : "không có");

export interface PalaceDigest {
  palace: ZiweiPalace;
  majors: string;
  borrowedFrom?: string;
  elementRelation: string;
  lucCat: string;
  lucSat: string;
  locMa: string;
  others: string;
  natalMutagens: string;
  phiHoaOut: string;
  phiHoaIn: string;
  kyXung: string;
  tptc: string;
  tptcId: string;
}

export function buildPalaceDigest(ziwei: ZiweiChart, facts: ChartFacts, palaceName: string): PalaceDigest {
  const palace = ziwei.palaces.find((p) => p.name === palaceName);
  if (!palace) throw new Error(`Không tìm thấy cung ${palaceName}`);
  const byName = new Map(ziwei.palaces.map((p) => [p.name, p]));
  const tptc = facts.ziwei.tptcByPalace.find((t) => t.palaceName === palaceName)!;
  const opposite = tptc.xungChieu ? byName.get(tptc.xungChieu.name) : undefined;

  const minors = palace.minorStars;
  const pick = (names: string[]) => minors.filter((s) => names.includes(s.name)).map(starText);
  const others = [
    ...minors.filter((s) => ![...LUC_CAT, ...LUC_SAT, ...LOC_MA].includes(s.name)).map(starText),
    ...palace.adjectiveStars.map((s) => s.name),
  ];

  const natal = [...palace.majorStars, ...palace.minorStars].filter((s) => s.mutagen).map((s) => `${s.name} Hóa ${s.mutagen}`);
  const out = palace.phiHoa.map((f) => `Hóa ${f.mutagen} ${f.star} → ${f.isSelf ? "Tự Hóa" : f.toPalace}`);
  const incoming = ziwei.palaces
    .filter((p) => p.name !== palaceName)
    .flatMap((p) => p.phiHoa.filter((f) => f.toPalace === palaceName).map((f) => `${p.name} (Can ${p.heavenlyStem}) Hóa ${f.mutagen} ${f.star}`));
  const kyXung = opposite
    ? ziwei.palaces.flatMap((p) =>
        p.phiHoa
          .filter((f) => f.mutagen === "Kỵ" && f.toPalace === opposite.name)
          .map((f) => `${p.name === palaceName ? "chính cung này" : p.name} Hóa Kỵ ${f.star} vào ${opposite.name}`)
      )
    : [];

  const tptcPalaces = [...tptc.tamHop, ...(tptc.xungChieu ? [tptc.xungChieu] : [])]
    .map((t) => byName.get(t.name))
    .filter((p): p is ZiweiPalace => Boolean(p));

  return {
    palace,
    majors: list(palace.majorStars.map(starText)),
    borrowedFrom:
      palace.majorStars.length === 0 && opposite
        ? `${opposite.name} (${opposite.earthlyBranch}): ${list(opposite.majorStars.map(starText))}`
        : undefined,
    elementRelation: facts.ziwei.palaceElements.find((p) => p.palaceName === palaceName)?.relation ?? "",
    lucCat: list(pick(LUC_CAT)),
    lucSat: list(pick(LUC_SAT)),
    locMa: list(pick(LOC_MA)),
    others: list(others),
    natalMutagens: list(natal),
    phiHoaOut: list(out),
    phiHoaIn: list(incoming),
    kyXung: list(kyXung),
    tptc: tptcPalaces
      .map((p) => `${p.name} (${p.earthlyBranch}): ${list([...p.majorStars, ...p.minorStars].map(starText))}`)
      .join(" | "),
    tptcId: tptc.id,
  };
}

export function palaceDisplayPrompt(palaceName: string): string {
  return `Luận cung ${palaceName} theo 4 bước`;
}

export function buildPalaceAnalysisPrompt(ziwei: ZiweiChart, facts: ChartFacts, palaceName: string): string {
  const d = buildPalaceDigest(ziwei, facts, palaceName);
  const p = d.palace;
  const flags = [
    p.isBodyPalace ? "Thân cư tại đây" : "",
    p.hasTuan ? "có Tuần" : "",
    p.hasTriet ? "có Triệt" : "",
  ]
    .filter(Boolean)
    .join(", ");

  return [
    `Luận giải riêng cung ${palaceName} theo đúng 4 bước dưới đây. Chỉ dùng dữ kiện đã tính sẵn; không tự thêm sao, không tự suy Tứ Hóa hay Phi Hóa.`,
    "",
    `DỮ KIỆN CUNG ${palaceName.toUpperCase()} (ĐÃ TÍNH SẴN):`,
    `- Vị trí: ${p.heavenlyStem} ${p.earthlyBranch}, Tràng Sinh ${p.changsheng12}, Thái Tuế ${p.thaiTueStar}, Đại hạn ${p.decadalRange[0]}–${p.decadalRange[1]} tuổi${flags ? `; ${flags}` : ""}.`,
    `- Bước 1 — Chính tinh: ${d.majors}${d.borrowedFrom ? ` (Vô Chính Diệu, mượn chính tinh cung xung chiếu ${d.borrowedFrom})` : ""}. [F.ZW.NGU_HANH] ${d.elementRelation}.`,
    `- Bước 2 — Lục Cát: ${d.lucCat}. Lục Sát: ${d.lucSat}. Lộc Tồn/Thiên Mã: ${d.locMa}. Sao khác: ${d.others}.`,
    `- Bước 3 — Tứ Hóa gốc tại cung: ${d.natalMutagens}. [F.ZW.PHI_HOA] Phi Hóa đi: ${d.phiHoaOut}. Hóa nhập từ cung khác: ${d.phiHoaIn}. Hóa Kỵ xung (vào cung đối diện): ${d.kyXung}.`,
    `- Bước 4 — [${d.tptcId}] ${d.tptc}.`,
    "",
    "YÊU CẦU TRÌNH BÀY:",
    "### Bước 1: Chính tinh & Ngũ hành — lực của chính tinh (Miếu/Vượng/Đắc/Bình/Hãm) và quan hệ Ngũ hành bản mệnh với cung.",
    "### Bước 2: Phụ tinh — Lục Cát phò tá hay Lục Sát phá cách, Lộc Tồn/Thiên Mã, vòng Thái Tuế.",
    "### Bước 3: Tứ Hóa — Tứ Hóa gốc, Phi Hóa đi, Hóa nhập và Kỵ xung theo bảng trên.",
    "### Bước 4: Tam Phương Tứ Chính — tác động từ hai cung tam hợp và cung xung chiếu.",
    "### Tổng kết & lời khuyên — khách quan, thực tế, không hù dọa.",
  ].join("\n");
}
