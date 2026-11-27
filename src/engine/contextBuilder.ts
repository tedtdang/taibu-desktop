import type { BaziChart, Profile, ZiweiChart } from "../types/chart";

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
    ziwei.horoscope
      ? `- **Vận hạn năm ${ziwei.horoscope.yearlyYear} (${ziwei.horoscope.yearlyAge} tuổi):** Lưu niên ${ziwei.horoscope.yearlyHeavenlyStem} ${ziwei.horoscope.yearlyEarthlyBranch} tại cung ${ziwei.horoscope.yearlyPalaceName} | Đại hạn tại cung ${ziwei.horoscope.decadalPalaceName}`
      : "",
    ...palaceLines,
  ]
    .filter(Boolean)
    .join("\n");
}
