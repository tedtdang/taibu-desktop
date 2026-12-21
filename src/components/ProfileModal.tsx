import { X } from "lucide-react";
import { LunarYear } from "lunar-javascript";
import { useMemo, useState, type FormEvent } from "react";
import { MAX_BIRTH_YEAR, MIN_BIRTH_YEAR } from "../lib/birthLimits";
import type { Gender, Profile } from "../types/chart";

interface ProfileModalProps {
  initial?: Profile | null;
  onClose: () => void;
  onSave: (profile: Profile) => void;
}

const GMT_OPTIONS = [
  { value: "GMT-12", label: "GMT-12" },
  { value: "GMT-11", label: "GMT-11" },
  { value: "GMT-10", label: "GMT-10 (Hawaii)" },
  { value: "GMT-9", label: "GMT-9 (Alaska)" },
  { value: "GMT-8", label: "GMT-8 (US Pacific)" },
  { value: "GMT-7", label: "GMT-7 (US Mountain)" },
  { value: "GMT-6", label: "GMT-6 (US Central)" },
  { value: "GMT-5", label: "GMT-5 (US Eastern)" },
  { value: "GMT-4", label: "GMT-4" },
  { value: "GMT-3", label: "GMT-3" },
  { value: "GMT-2", label: "GMT-2" },
  { value: "GMT-1", label: "GMT-1" },
  { value: "GMT+0", label: "GMT+0 (UTC / London)" },
  { value: "GMT+1", label: "GMT+1 (Paris / Berlin)" },
  { value: "GMT+2", label: "GMT+2" },
  { value: "GMT+3", label: "GMT+3" },
  { value: "GMT+4", label: "GMT+4" },
  { value: "GMT+5", label: "GMT+5" },
  { value: "GMT+6", label: "GMT+6" },
  { value: "GMT+7", label: "GMT+7 (Việt Nam, Thái Lan)" },
  { value: "GMT+8", label: "GMT+8 (Trung Quốc, Singapore)" },
  { value: "GMT+9", label: "GMT+9 (Nhật Bản, Hàn Quốc)" },
  { value: "GMT+10", label: "GMT+10 (Sydney)" },
  { value: "GMT+11", label: "GMT+11" },
  { value: "GMT+12", label: "GMT+12" },
  { value: "GMT+13", label: "GMT+13" },
  { value: "GMT+14", label: "GMT+14" },
];

export function ProfileModal({ initial, onClose, onSave }: ProfileModalProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [year, setYear] = useState(initial?.birth.year ?? 1995);
  const [month, setMonth] = useState(initial?.birth.month ?? 8);
  const [day, setDay] = useState(initial?.birth.day ?? 15);
  const [hour, setHour] = useState(initial?.birth.hour ?? 10);
  const [minute, setMinute] = useState(initial?.birth.minute ?? 30);
  const [gender, setGender] = useState<Gender>(initial?.birth.gender ?? "male");
  const [isLunar, setIsLunar] = useState(initial?.birth.isLunar ?? false);
  const [isLeapMonth, setIsLeapMonth] = useState(
    initial?.birth.isLeapMonth ?? false
  );
  const [gmt, setGmt] = useState(initial?.gmt ?? "GMT+7");
  const [note, setNote] = useState(initial?.note ?? "");
  const [formError, setFormError] = useState<string | null>(null);

  const leapMonthOfYear = useMemo(() => {
    const y = Number(year);
    if (!Number.isFinite(y) || y < MIN_BIRTH_YEAR || y > MAX_BIRTH_YEAR) return 0;
    try {
      return LunarYear.fromYear(y).getLeapMonth();
    } catch {
      return 0;
    }
  }, [year]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (isLunar && isLeapMonth) {
      if (leapMonthOfYear === 0) {
        setFormError(`Năm ${year} Âm lịch không có tháng nhuận.`);
        return;
      }
      if (leapMonthOfYear !== Number(month)) {
        setFormError(
          `Năm ${year} Âm lịch chỉ nhuận tháng ${leapMonthOfYear}, không phải tháng ${month}.`
        );
        return;
      }
    }
    const trimmed = name.trim() || "Hồ sơ mới";
    onSave({
      id: initial?.id ?? crypto.randomUUID(),
      name: trimmed,
      birth: {
        year: Number(year),
        month: Number(month),
        day: Number(day),
        hour: Number(hour),
        minute: Number(minute),
        gender,
        isLunar,
        isLeapMonth: isLunar ? isLeapMonth : false,
      },
      gmt,
      note: note.trim() || undefined,
      createdAt: initial?.createdAt ?? new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-stone-900">
            {initial ? "Chỉnh sửa hồ sơ" : "Tạo hồ sơ lá số mới"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label htmlFor="profile-name" className="mb-1 block text-xs font-medium text-stone-700">
              Họ và tên
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Nguyễn Văn A"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-700">
                Giới tính
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-stone-700">
                Loại lịch nhập
              </label>
              <select
                value={isLunar ? "lunar" : "solar"}
                onChange={(e) => setIsLunar(e.target.value === "lunar")}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="solar">Dương lịch</option>
                <option value="lunar">Âm lịch</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-700">
                Ngày
              </label>
              <input
                type="number"
                min={1}
                max={31}
                required
                value={day}
                onChange={(e) => setDay(Number(e.target.value))}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-700">
                Tháng
              </label>
              <input
                type="number"
                min={1}
                max={12}
                required
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-700">
                Năm
              </label>
              <input
                type="number"
                min={MIN_BIRTH_YEAR}
                max={MAX_BIRTH_YEAR}
                required
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-700">
                Giờ sinh (0–23, giờ local)
              </label>
              <input
                type="number"
                min={0}
                max={23}
                required
                value={hour}
                onChange={(e) => setHour(Number(e.target.value))}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-700">
                Phút sinh (0–59)
              </label>
              <input
                type="number"
                min={0}
                max={59}
                required
                value={minute}
                onChange={(e) => setMinute(Number(e.target.value))}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          {isLunar && (
            <div className="space-y-1">
              <label className="flex items-center gap-2 text-xs text-stone-700">
                <input
                  type="checkbox"
                  checked={isLeapMonth}
                  onChange={(e) => setIsLeapMonth(e.target.checked)}
                  className="rounded border-stone-300 text-emerald-700 focus:ring-emerald-600"
                />
                Tháng nhuận âm lịch
              </label>
              <p className="text-[11px] text-stone-500">
                {leapMonthOfYear > 0
                  ? `Năm ${year} Âm lịch nhuận tháng ${leapMonthOfYear}.`
                  : `Năm ${year} Âm lịch không có tháng nhuận.`}
              </p>
            </div>
          )}

          {formError && (
            <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-stone-700">
              Múi giờ (GMT)
            </label>
            <select
              value={gmt}
              onChange={(e) => setGmt(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            >
              {GMT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="profile-note" className="mb-1 block text-xs font-medium text-stone-700">
              Ghi chú
            </label>
            <input
              id="profile-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Sinh tại Hà Nội"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              Lưu hồ sơ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
