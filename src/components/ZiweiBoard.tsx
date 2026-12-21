import { getStarElement } from "../engine/starElements";
import type { ElementName, ZiweiChart, ZiweiPalace } from "../types/chart";

const STAR_ELEMENT_TEXT: Record<ElementName, string> = {
  Kim: "text-yellow-700",
  Mộc: "text-emerald-700",
  Thủy: "text-sky-700",
  Hỏa: "text-rose-700",
  Thổ: "text-amber-900",
};

const STAR_ELEMENT_DOT: Record<ElementName, string> = {
  Kim: "bg-yellow-600",
  Mộc: "bg-emerald-600",
  Thủy: "bg-sky-600",
  Hỏa: "bg-rose-600",
  Thổ: "bg-amber-800",
};

function starElementClass(starName: string, fallback = "text-stone-700"): string {
  const el = getStarElement(starName);
  return el ? STAR_ELEMENT_TEXT[el] : fallback;
}

function starTitle(starName: string): string | undefined {
  const el = getStarElement(starName);
  return el ? `${starName} (${el})` : undefined;
}

interface ZiweiBoardProps {
  chart: ZiweiChart;
  targetYear: number;
  onTargetYearChange: (year: number) => void;
}

// Traditional 4x4 grid coordinates [row, col] (0-indexed) mapped by Earthly Branch
const BRANCH_GRID_POS: Record<string, [number, number]> = {
  Tỵ: [0, 0],
  Ngọ: [0, 1],
  Mùi: [0, 2],
  Thân: [0, 3],
  Thìn: [1, 0],
  Dậu: [1, 3],
  Mão: [2, 0],
  Tuất: [2, 3],
  Dần: [3, 0],
  Sửu: [3, 1],
  Tý: [3, 2],
  Hợi: [3, 3],
};

function mutagenBadgeClass(m: "Lộc" | "Quyền" | "Khoa" | "Kỵ") {
  switch (m) {
    case "Lộc":
      return "bg-emerald-600 text-white";
    case "Quyền":
      return "bg-amber-600 text-white";
    case "Khoa":
      return "bg-sky-600 text-white";
    case "Kỵ":
      return "bg-rose-600 text-white";
  }
}

const GOOD_STARS = new Set([
  "Tả Phụ",
  "Hữu Bật",
  "Văn Xương",
  "Văn Khúc",
  "Thiên Khôi",
  "Thiên Việt",
  "Lộc Tồn",
  "Thiên Mã",
  "Ân Quang",
  "Thiên Quý",
  "Tam Thai",
  "Bát Tọa",
  "Thai Phụ",
  "Phong Cáo",
  "Long Trì",
  "Phượng Các",
  "Thiên Quan",
  "Thiên Phúc",
  "Thiên Đức",
  "Nguyệt Đức",
  "Giải Thần",
  "Niên Giải",
  "Nguyệt Giải",
  "Thiên Tài",
  "Thiên Thọ",
  "Hỷ Thần",
  "Thanh Long",
  "Bác Sĩ",
  "Tướng Quân",
  "Tấu Thư",
  "Thiên Trù",
  "Thiếu Dương",
  "Thiếu Âm",
  "Long Đức",
  "Phúc Đức",
  "Thiên Hỷ",
  "Hồng Loan",
]);

const BAD_STARS = new Set([
  "Kình Dương",
  "Đà La",
  "Hỏa Tinh",
  "Linh Tinh",
  "Địa Không",
  "Địa Kiếp",
  "Thiên Không",
  "Thiên Hình",
  "Thiên Diêu",
  "Hàm Trì",
  "Cô Thần",
  "Quả Tú",
  "Thiên Khốc",
  "Thiên Hư",
  "Âm Sát",
  "Phi Liêm",
  "Phá Toái",
  "Tiểu Hao",
  "Đại Hao",
  "Bệnh Phù",
  "Phục Binh",
  "Quan Phủ",
  "Thiên Thương",
  "Thiên Sứ",
  "Kiếp Sát",
  "Tai Sát",
  "Thiên Sát",
  "Nguyệt Sát",
  "Vong Thần",
  "Chỉ Bối",
  "Tức Thần",
  "Tang Môn",
  "Quan Phù",
  "Tử Phù",
  "Tuế Phá",
  "Bạch Hổ",
  "Điếu Khách",
  "Trực Phù",
]);

function PalaceCard({
  palace,
  isYearly,
  isDecadal,
}: {
  palace: ZiweiPalace;
  isYearly: boolean;
  isDecadal: boolean;
}) {
  const isSoul = palace.name === "Mệnh";

  return (
    <div
      className={`flex h-full min-h-[155px] flex-col justify-between rounded-xl border p-2.5 text-xs transition ${
        isSoul
          ? "border-emerald-500 bg-emerald-50/60 shadow-sm"
          : "border-stone-200 bg-white"
      }`}
    >
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-1 border-b border-stone-100 pb-1">
          <div className="flex items-center gap-1">
            <span className="font-bold text-stone-900">{palace.name}</span>
            {palace.isBodyPalace && (
              <span className="rounded bg-amber-100 px-1 py-0.5 text-[10px] font-semibold text-amber-800">
                Thân
              </span>
            )}
            {isDecadal && (
              <span className="rounded bg-sky-100 px-1 py-0.5 text-[10px] font-medium text-sky-800">
                Đ.Hạn
              </span>
            )}
            {isYearly && (
              <span className="rounded bg-rose-100 px-1 py-0.5 text-[10px] font-medium text-rose-800">
                L.Niên
              </span>
            )}
          </div>
          <span className="text-[11px] font-medium text-stone-500">
            {palace.heavenlyStem} {palace.earthlyBranch}
          </span>
        </div>

        <div className="space-y-0.5">
          {palace.majorStars.length === 0 ? (
            <div className="text-[11px] italic text-stone-400">Vô chính diệu</div>
          ) : (
            palace.majorStars.map((s, idx) => (
              <div key={idx} className="flex items-center justify-between gap-1">
                <span
                  title={starTitle(s.name)}
                  className={`font-semibold ${starElementClass(s.name, "text-stone-800")}`}
                >
                  {s.name}
                  {s.brightness ? (
                    <span className="ml-1 text-[10px] font-normal text-stone-500">
                      ({s.brightness})
                    </span>
                  ) : null}
                </span>
                {s.mutagen && (
                  <span
                    className={`rounded px-1 text-[10px] font-semibold ${mutagenBadgeClass(s.mutagen)}`}
                  >
                    {s.mutagen}
                  </span>
                )}
              </div>
            ))
          )}
        </div>

        {(() => {
          const allSubStars: Array<{
            name: string;
            isMinor: boolean;
            isThaiTue?: boolean;
            mutagen?: "Lộc" | "Quyền" | "Khoa" | "Kỵ";
          }> = [
            ...palace.minorStars.map((s) => ({
              name: s.name,
              isMinor: true,
              mutagen: s.mutagen,
            })),
            ...(palace.thaiTueStar
              ? [{ name: palace.thaiTueStar, isMinor: false, isThaiTue: true }]
              : []),
            ...palace.adjectiveStars.map((s) => ({
              name: s.name,
              isMinor: false,
            })),
          ];

          const goodStars = allSubStars.filter(
            (s) =>
              s.mutagen !== "Kỵ" &&
              (GOOD_STARS.has(s.name) ||
                s.mutagen === "Lộc" ||
                s.mutagen === "Quyền" ||
                s.mutagen === "Khoa")
          );
          const badStars = allSubStars.filter(
            (s) => BAD_STARS.has(s.name) || s.mutagen === "Kỵ"
          );
          const neutralStars = allSubStars.filter(
            (s) => !goodStars.includes(s) && !badStars.includes(s)
          );

          if (allSubStars.length === 0) return null;

          return (
            <div className="mt-2 grid grid-cols-3 gap-1 border-t border-stone-100 pt-1.5 text-[10px] leading-tight">
              <div className="space-y-0.5 text-left">
                {goodStars.map((s, idx) => (
                  <div
                    key={idx}
                    title={starTitle(s.name)}
                    className={`flex items-center gap-0.5 ${
                      s.isThaiTue || s.isMinor ? "font-semibold " : ""
                    }${starElementClass(s.name)}`}
                  >
                    <span>{s.name}</span>
                    {s.mutagen && (
                      <span
                        className={`rounded px-0.5 text-[9px] font-semibold ${mutagenBadgeClass(s.mutagen)}`}
                      >
                        {s.mutagen}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-0.5 text-center">
                {neutralStars.map((s, idx) => (
                  <div
                    key={idx}
                    title={starTitle(s.name)}
                    className={`flex items-center justify-center gap-0.5 ${
                      s.isThaiTue ? "font-semibold " : ""
                    }${starElementClass(s.name, "text-stone-500")}`}
                  >
                    <span>{s.name}</span>
                    {s.mutagen && (
                      <span
                        className={`rounded px-0.5 text-[9px] font-semibold ${mutagenBadgeClass(s.mutagen)}`}
                      >
                        {s.mutagen}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-0.5 text-right">
                {badStars.map((s, idx) => (
                  <div
                    key={idx}
                    title={starTitle(s.name)}
                    className={`flex items-center justify-end gap-0.5 ${
                      s.isMinor ? "font-semibold " : ""
                    }${starElementClass(s.name, "text-stone-500")}`}
                  >
                    <span>{s.name}</span>
                    {s.mutagen && (
                      <span
                        className={`rounded px-0.5 text-[9px] font-semibold ${mutagenBadgeClass(s.mutagen)}`}
                      >
                        {s.mutagen}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-stone-100 pt-1 text-[10px] text-stone-400">
        <div className="flex items-center gap-1">
          <span>{palace.changsheng12}</span>
          {palace.hasTuan && (
            <span className="rounded bg-stone-800 px-1 py-0.2 text-[9px] font-bold text-white">
              TUẦN
            </span>
          )}
          {palace.hasTriet && (
            <span className="rounded bg-purple-700 px-1 py-0.2 text-[9px] font-bold text-white">
              TRIỆT
            </span>
          )}
        </div>
        <span>
          {palace.decadalRange[0]}–{palace.decadalRange[1]}
        </span>
      </div>
    </div>
  );
}

export function ZiweiBoard({
  chart,
  targetYear,
  onTargetYearChange,
}: ZiweiBoardProps) {
  const grid: Array<Array<ZiweiPalace | null>> = [
    [null, null, null, null],
    [null, null, null, null],
    [null, null, null, null],
    [null, null, null, null],
  ];

  for (const p of chart.palaces) {
    const pos = BRANCH_GRID_POS[p.earthlyBranch];
    if (pos) {
      grid[pos[0]][pos[1]] = p;
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2">
        {grid.map((row, r) =>
          row.map((palace, c) => {
            // Center 2x2 area (rows 1..2, cols 1..2)
            if ((r === 1 || r === 2) && (c === 1 || c === 2)) {
              if (r === 1 && c === 1) {
                return (
                  <div
                    key="center"
                    className="col-span-2 row-span-2 flex flex-col justify-between rounded-xl border border-amber-200 bg-amber-50/50 p-4 text-xs"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-stone-900">
                          Thiên Bàn Tử Vi
                        </span>
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          {chart.fiveElementsClass}
                        </span>
                      </div>
                      <div className="text-stone-600">
                        <div>
                          <strong>Dương lịch:</strong> {chart.solarDateText}
                        </div>
                        <div>
                          <strong>Âm lịch:</strong> {chart.lunarDateText}
                        </div>
                        <div>
                          <strong>Giờ sinh:</strong> {chart.timeName} ({chart.timeRange})
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-1 text-stone-700">
                        <div className="rounded-lg bg-white/80 p-2">
                          <div className="text-[10px] text-stone-400">Mệnh chủ</div>
                          <div className="font-semibold">{chart.soulStar}</div>
                        </div>
                        <div className="rounded-lg bg-white/80 p-2">
                          <div className="text-[10px] text-stone-400">Thân chủ</div>
                          <div className="font-semibold">{chart.bodyStar}</div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px]">
                      <span className="font-medium text-stone-500">Ngũ hành sao:</span>
                      {(["Kim", "Mộc", "Thủy", "Hỏa", "Thổ"] as ElementName[]).map((el) => (
                        <span key={el} className={`inline-flex items-center gap-1 font-medium ${STAR_ELEMENT_TEXT[el]}`}>
                          <span className={`inline-block h-2 w-2 rounded-full ${STAR_ELEMENT_DOT[el]}`} />
                          {el}
                        </span>
                      ))}
                    </div>

                    <div className="mt-2 border-t border-amber-200/80 pt-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[11px] font-medium text-stone-700">
                          Xem vận hạn năm:
                        </label>
                        <input
                          type="number"
                          min={1900}
                          max={2100}
                          value={targetYear}
                          onChange={(e) =>
                            onTargetYearChange(
                              Number(e.target.value) || new Date().getFullYear()
                            )
                          }
                          className="w-20 rounded-md border border-amber-300 bg-white px-2 py-1 text-xs font-semibold text-stone-800 focus:border-emerald-600 focus:outline-none"
                        />
                      </div>
                      {chart.horoscope && (
                        <div className="mt-1.5 text-[11px] text-stone-600">
                          Lưu niên{" "}
                          <strong>
                            {chart.horoscope.yearlyHeavenlyStem}{" "}
                            {chart.horoscope.yearlyEarthlyBranch}
                          </strong>{" "}
                          ({chart.horoscope.yearlyAge} tuổi) tại{" "}
                          <strong>{chart.horoscope.yearlyPalaceName}</strong> · Đại hạn tại{" "}
                          <strong>{chart.horoscope.decadalPalaceName}</strong>
                        </div>
                      )}
                    </div>
                  </div>
                );
              }
              return null;
            }

            if (!palace) {
              return <div key={`${r}-${c}`} />;
            }

            return (
              <PalaceCard
                key={palace.index}
                palace={palace}
                isYearly={chart.horoscope?.yearlyPalaceName === palace.name}
                isDecadal={chart.horoscope?.decadalPalaceName === palace.name}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
