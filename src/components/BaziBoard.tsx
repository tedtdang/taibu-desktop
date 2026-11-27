import type { BaziChart, ElementName } from "../types/chart";

interface BaziBoardProps {
  chart: BaziChart;
}

const ELEMENT_COLORS: Record<ElementName, string> = {
  Kim: "bg-amber-100 text-amber-900 border-amber-300",
  Mộc: "bg-emerald-100 text-emerald-900 border-emerald-300",
  Thủy: "bg-sky-100 text-sky-900 border-sky-300",
  Hỏa: "bg-rose-100 text-rose-900 border-rose-300",
  Thổ: "bg-stone-200 text-stone-900 border-stone-300",
};

const ELEMENT_BAR_COLORS: Record<ElementName, string> = {
  Kim: "bg-amber-500",
  Mộc: "bg-emerald-600",
  Thủy: "bg-sky-500",
  Hỏa: "bg-rose-500",
  Thổ: "bg-stone-500",
};

export function BaziBoard({ chart }: BaziBoardProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-stone-200 bg-white p-4 text-xs text-stone-600">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong>Dương lịch:</strong> {chart.solarDateText} ·{" "}
            <strong>Tiết khí:</strong> {chart.solarTermText}
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
            Nhật chủ: {chart.dayMaster} ({chart.dayMasterElement})
          </span>
        </div>
      </div>

      {/* 4 Pillars */}
      <div className="grid grid-cols-4 gap-3">
        {chart.pillars.map((p) => (
          <div
            key={p.label}
            className="flex flex-col rounded-xl border border-stone-200 bg-white p-3 text-center shadow-xs"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
              Trụ {p.label}
            </div>
            <div className="mt-1 text-[11px] font-medium text-emerald-700">
              {p.stemTenGod}
            </div>

            <div className="my-2 space-y-1.5">
              <div
                className={`rounded-lg border py-2 text-base font-bold ${ELEMENT_COLORS[p.stemElement]}`}
              >
                {p.stem}
                <span className="ml-1 text-[10px] font-normal">
                  ({p.stemElement})
                </span>
              </div>
              <div
                className={`rounded-lg border py-2 text-base font-bold ${ELEMENT_COLORS[p.branchElement]}`}
              >
                {p.branch}
                <span className="ml-1 text-[10px] font-normal">
                  ({p.branchElement})
                </span>
              </div>
            </div>

            <div className="border-t border-stone-100 pt-2 text-left text-[11px]">
              <div className="mb-1 font-medium text-stone-500">Tàng can:</div>
              <div className="space-y-0.5">
                {p.hiddenStems.map((h, i) => (
                  <div key={i} className="flex justify-between text-stone-700">
                    <span>{h.stem}</span>
                    <span className="text-stone-400">{h.tenGod}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-2 border-t border-stone-100 pt-1.5 text-[10px] text-stone-500">
              {p.lifeStage} · {p.naYin}
            </div>
          </div>
        ))}
      </div>

      {/* Five Elements distribution */}
      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <div className="mb-2.5 text-xs font-semibold text-stone-800">
          Phân bổ Ngũ Hành (8 chữ Tứ Trụ)
        </div>
        <div className="grid grid-cols-5 gap-3">
          {(Object.keys(chart.elementCounts) as ElementName[]).map((el) => {
            const count = chart.elementCounts[el];
            const pct = Math.round((count / 8) * 100);
            return (
              <div key={el} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-stone-700">{el}</span>
                  <span className="font-semibold text-stone-900">{count}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-stone-100">
                  <div
                    className={`h-full rounded-full ${ELEMENT_BAR_COLORS[el]}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dai Van */}
      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-semibold text-stone-800">
            Đại Vận (10 năm / vận)
          </span>
          <span className="text-[11px] text-stone-500">
            Khởi vận: {chart.startAgeText}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
          {chart.dayun.map((d) => (
            <div
              key={d.index}
              className="rounded-lg border border-stone-200 bg-stone-50 p-2 text-center"
            >
              <div className="text-[10px] text-stone-500">{d.startAge} tuổi</div>
              <div className="my-0.5 text-xs font-bold text-stone-900">
                {d.stemBranch}
              </div>
              <div className="text-[10px] text-stone-400">
                {d.startYear}–{d.endYear}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
