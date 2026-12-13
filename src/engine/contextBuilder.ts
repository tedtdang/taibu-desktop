import type { BaziChart, Profile, ZiweiChart, ZiweiPalace } from "../types/chart";
import { buildChartFacts } from "./chartFacts";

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
  const facts = buildChartFacts(bazi, ziwei);

  const baziLines = bazi.pillars.map(
    (p) =>
      `- **Trụ ${p.label}:** ${p.stemBranch} (${p.stemTenGod}) | Hành: ${p.stemElement}/${p.branchElement} | Tàng can: ${p.hiddenStems.map((h) => `${h.stem} (${h.tenGod})`).join(", ")} | Trường sinh: ${p.lifeStage}`
  );

  const elementsLine = Object.entries(bazi.elementCounts)
    .map(([k, v]) => `${k}: ${v}`)
    .join(", ");

  const weightedElementsLine = Object.entries(bazi.weightedElementCounts)
    .map(([k, v]) => `${k}: ${v}`)
    .join(", ");

  const dayunLine = bazi.dayun
    .map((d) => `${d.startAge}t (${d.startYear}–${d.endYear}): ${d.stemBranch} [${d.stemTenGod}]`)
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
    const adjectives = [p.thaiTueStar, ...p.adjectiveStars.map((s) => s.name)]
      .filter(Boolean)
      .join(", ");
    const bodyTag = p.isBodyPalace ? " [Cung Thân]" : "";
    const tuanTrietTags = [p.hasTuan ? "Tuần" : "", p.hasTriet ? "Triệt" : ""]
      .filter(Boolean)
      .join("/");
    const ttSuffix = tuanTrietTags ? ` [${tuanTrietTags}]` : "";
    return `- **${p.name}${bodyTag}${ttSuffix}** (${p.heavenlyStem} ${p.earthlyBranch}, Đại hạn ${p.decadalRange[0]}–${p.decadalRange[1]}): Chính tinh: ${majors || "Vô chính diệu"} | Trợ tinh: ${minors || "Không"} | Phụ tinh: ${adjectives || "Không"}`;
  });

  const tptcLines = facts.ziwei.tptcByPalace.map((item) => {
    const tamHopStr = item.tamHop.map(formatPalaceBrief).join(" ; ");
    const oppStr = item.xungChieu ? formatPalaceBrief(item.xungChieu) : "Không";
    return `- [${item.id}] **${item.palaceName} (${item.earthlyBranch})**: Bản cung [${formatPalaceBrief(item.self)}] | Tam hợp [${tamHopStr}] | Đối cung [${oppStr}]`;
  });

  return [
    `## Hồ sơ: ${profile.name} (${genderLabel})${profile.note ? ` · ${profile.note}` : ""}`,
    `- Ngày dương lịch: ${bazi.solarDateText}`,
    `- Ngày âm lịch (Tử Vi): ${ziwei.lunarDateText} | Giờ ${ziwei.timeName} (${ziwei.timeRange})`,
    `- Tiết khí (Bát Tự): ${bazi.solarTermText}`,
    "",
    `### 1. BÁT TỰ (Lịch Tiết Khí)`,
    `- **Nhật chủ:** ${bazi.dayMaster} (${bazi.dayMasterElement}) | Khởi vận: ${bazi.startAgeText}`,
    ...baziLines,
    `- **Ngũ hành (8 chữ lộ):** ${elementsLine}`,
    `- **Ngũ hành (có trọng số Nguyệt Lệnh + Tàng Can):** ${weightedElementsLine}`,
    `- [${facts.bazi.strengthId}] **Vượng/Nhược ước tính:** ${facts.bazi.strengthLabel} (${facts.bazi.strengthReason})`,
    `- [${facts.bazi.interactionsId}] **Tương tác Địa Chi:** ${facts.bazi.interactions.length > 0 ? facts.bazi.interactions.join("; ") : "Không có xung/hợp/hình nổi bật"}`,
    `- [${facts.bazi.tenGodsId}] **Thập Thần của 10 Can theo Nhật chủ ${bazi.dayMaster} (chỉ chép từ bảng này):** ${facts.bazi.tenGods
      .map((t) => `${t.stem} = ${t.tenGod}`)
      .join(", ")}`,
    `- [${facts.bazi.yearlyId}] **Lưu Niên năm ${facts.bazi.yearlyYear}:** ${facts.bazi.yearlyGanZhi}`,
    `- **Đại vận:** ${dayunLine}`,
    "",
    `### 2. TỬ VI ĐẨU SỐ (Lịch Âm - Tuần/Triệt & Vòng Thái Tuế Việt Nam)`,
    `- **Cục:** ${ziwei.fiveElementsClass} | **Mệnh chủ:** ${ziwei.soulStar} | **Thân chủ:** ${ziwei.bodyStar} | **Cung Mệnh / Thân:** ${ziwei.soulPalaceName} / ${ziwei.bodyPalaceName}`,
    `- [${facts.ziwei.menhThanId}] **Mệnh tại ${facts.ziwei.menhBranch}; Thân cư ${facts.ziwei.bodyPalaceName} (${facts.ziwei.bodyBranch})** — ${
      facts.ziwei.bodyPalaceName === "Mệnh" ? "Mệnh Thân đồng cung" : "Mệnh và Thân KHÔNG đồng cung"
    }`,
    `- [F.ZW.TUAN_TRIET] **Tuần:** ${ziwei.tuanBranches.join(" – ")} | **Triệt:** ${ziwei.trietBranches.join(" – ")}`,
    ziwei.horoscope
      ? `- [F.ZW.HOROSCOPE] **Vận hạn năm ${ziwei.horoscope.yearlyYear} (${ziwei.horoscope.yearlyAge} tuổi):** Lưu niên ${ziwei.horoscope.yearlyHeavenlyStem} ${ziwei.horoscope.yearlyEarthlyBranch} tại cung ${ziwei.horoscope.yearlyPalaceName} | Đại hạn tại cung ${ziwei.horoscope.decadalPalaceName}`
      : "",
    ...palaceLines,
    "",
    `### 3. BẢNG TAM PHƯƠNG TỨ CHÍNH 12 CUNG (ĐÃ TÍNH SẴN — CHỈ TRÍCH DẪN THEO BẢNG NÀY)`,
    ...tptcLines,
    "",
    `### 4. NGŨ HÀNH BẢN MỆNH & 12 CUNG (ĐÃ TÍNH SẴN)`,
    `- [${facts.ziwei.nguHanhId}] **Năm ${ziwei.yearGanZhi} — ${facts.ziwei.menhCuc}.**`,
    ...facts.ziwei.palaceElements.map(
      (p) => `- [${facts.ziwei.nguHanhId}] ${p.palaceName} (${p.earthlyBranch}): ${p.relation}`
    ),
    "",
    `### 5. PHI HÓA THEO CAN CUNG (ĐÃ TÍNH SẴN — CHỈ DÙNG BẢNG NÀY KHI LUẬN PHI HÓA/TỰ HÓA)`,
    ...facts.ziwei.phiHoa.map(
      (p) => `- [${facts.ziwei.phiHoaId}] ${p.palaceName} (Can ${p.heavenlyStem}): ${p.text}`
    ),
  ]
    .filter(Boolean)
    .join("\n");
}
