import type { BaziChart, Profile, ZiweiChart, ZiweiPalace } from "../types/chart";

const BRANCHES = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];

function getTamPhuongTuChinh(palaces: ZiweiPalace[], center: ZiweiPalace): {
  self: ZiweiPalace;
  tamHop: ZiweiPalace[];
  xungChieu: ZiweiPalace | undefined;
} {
  const idx = BRANCHES.indexOf(center.earthlyBranch);
  const b1 = BRANCHES[(idx + 4) % 12];
  const b2 = BRANCHES[(idx + 8) % 12];
  const opp = BRANCHES[(idx + 6) % 12];
  return {
    self: center,
    tamHop: palaces.filter((p) => p.earthlyBranch === b1 || p.earthlyBranch === b2),
    xungChieu: palaces.find((p) => p.earthlyBranch === opp),
  };
}

function formatPalaceBrief(p: ZiweiPalace): string {
  const stars = [
    ...p.majorStars.map((s) => `${s.name}${s.mutagen ? `[${s.mutagen}]` : ""}`),
    ...p.minorStars.map((s) => `${s.name}${s.mutagen ? `[${s.mutagen}]` : ""}`),
  ];
  return `${p.name} (${p.earthlyBranch}): ${stars.join(", ") || "Không có chính/trợ tinh chính"}`;
}

export function buildChartContext(
  profile: Profile,
  bazi: BaziChart,
  ziwei: ZiweiChart
): string {
  const genderLabel = profile.birth.gender === "male" ? "Nam" : "Nữ";

  const baziLines = bazi.pillars.map(
    (p) =>
      `- **Trụ ${p.label}:** ${p.stemBranch} (${p.stemTenGod}) | Hành: ${p.stemElement}/${p.branchElement} | Tàng can: ${p.hiddenStems.map((h) => `${h.stem} (${h.tenGod})`).join(", ")} | Trường sinh: ${p.lifeStage}`
  );

  const elementsLine = Object.entries(bazi.elementCounts)
    .map(([k, v]) => `${k}: ${v}`)
    .join(", ");

  const dayunLine = bazi.dayun
    .map((d) => `${d.startAge}t (${d.startYear}–${d.endYear}): ${d.stemBranch}`)
    .join(" | ");

  const palaceLines = ziwei.palaces.map((p) => {
    const majors = p.majorStars
      .map(
        (s) =>
          `${s.name}${s.brightness ? ` (${s.brightness})` : ""}${s.mutagen ? ` [Hóa ${s.mutagen}]` : ""}`
      )
      .join(", ");
    const minors = p.minorStars
      .map((s) => `${s.name}${s.mutagen ? ` [Hóa ${s.mutagen}]` : ""}`)
      .join(", ");
    const adjectives = [
      p.thaiTueStar,
      ...p.adjectiveStars.map((s) => s.name),
    ]
      .filter(Boolean)
      .join(", ");
    const bodyTag = p.isBodyPalace ? " [Cung Thân]" : "";
    const tuanTrietTags = [
      p.hasTuan ? "Tuần" : "",
      p.hasTriet ? "Triệt" : "",
    ]
      .filter(Boolean)
      .join("/");
    const ttSuffix = tuanTrietTags ? ` [${tuanTrietTags}]` : "";
    return `- **${p.name}${bodyTag}${ttSuffix}** (${p.heavenlyStem} ${p.earthlyBranch}, Đại hạn ${p.decadalRange[0]}–${p.decadalRange[1]}): Chính tinh: ${majors || "Vô chính diệu"} | Trợ tinh: ${minors || "Không"} | Phụ tinh: ${adjectives || "Không"}`;
  });

  const menhPalace = ziwei.palaces.find((p) => p.name === "Mệnh");
  const menhTptc = menhPalace ? getTamPhuongTuChinh(ziwei.palaces, menhPalace) : null;
  const menhTptcText = menhTptc
    ? [
        `- **Tam Phương Tứ Chính của Mệnh (${menhTptc.self.earthlyBranch}) — CHỈ các cung sau mới chiếu trực tiếp vào Mệnh:**`,
        `  + Bản cung: ${formatPalaceBrief(menhTptc.self)}`,
        ...menhTptc.tamHop.map((p) => `  + Tam hợp: ${formatPalaceBrief(p)}`),
        menhTptc.xungChieu ? `  + Xung chiếu (Đối cung): ${formatPalaceBrief(menhTptc.xungChieu)}` : "",
      ].filter(Boolean)
    : [];

  return [
    `## Hồ sơ: ${profile.name} (${genderLabel})`,
    `- Ngày dương lịch: ${bazi.solarDateText}`,
    `- Ngày âm lịch (Tử Vi): ${ziwei.lunarDateText} | Giờ ${ziwei.timeName} (${ziwei.timeRange})`,
    `- Tiết khí (Bát Tự): ${bazi.solarTermText}`,
    "",
    `### 1. BÁT TỰ (Lịch Tiết Khí)`,
    `- **Nhật chủ:** ${bazi.dayMaster} (${bazi.dayMasterElement}) | Khởi vận: ${bazi.startAgeText}`,
    ...baziLines,
    `- **Ngũ hành (8 chữ):** ${elementsLine}`,
    `- **Đại vận:** ${dayunLine}`,
    "",
    `### 2. TỬ VI ĐẨU SỐ (Lịch Âm - Tuần/Triệt & Vòng Thái Tuế Việt Nam)`,
    `- **Cục:** ${ziwei.fiveElementsClass} | **Mệnh chủ:** ${ziwei.soulStar} | **Thân chủ:** ${ziwei.bodyStar} | **Cung Mệnh / Thân:** ${ziwei.soulPalaceName} / ${ziwei.bodyPalaceName}`,
    `- **Tuần:** ${ziwei.tuanBranches.join(" – ")} | **Triệt:** ${ziwei.trietBranches.join(" – ")}`,
    ...menhTptcText,
    ziwei.horoscope
      ? `- **Vận hạn năm ${ziwei.horoscope.yearlyYear} (${ziwei.horoscope.yearlyAge} tuổi):** Lưu niên ${ziwei.horoscope.yearlyHeavenlyStem} ${ziwei.horoscope.yearlyEarthlyBranch} tại cung ${ziwei.horoscope.yearlyPalaceName} | Đại hạn tại cung ${ziwei.horoscope.decadalPalaceName}`
      : "",
    ...palaceLines,
  ]
    .filter(Boolean)
    .join("\n");
}
