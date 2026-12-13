import type { BirthInput, Gender } from "../types/chart";

export const EVAL_TARGET_YEAR = 2026;
export const EVAL_FROZEN_NOW = new Date(2026, 5, 15, 12, 0, 0);

export type EvalTag =
  | "lap-xuan"
  | "tiet-khi"
  | "tet-gap"
  | "da-ty"
  | "tao-ty"
  | "am-lich"
  | "thang-nhuan"
  | "bien-gio"
  | "bien-nam"
  | "gioi-tinh"
  | "pho-thong";

export interface EvalCase {
  id: string;
  label: string;
  tags: EvalTag[];
  input: BirthInput;
}

function c(
  n: number,
  label: string,
  tags: EvalTag[],
  datetime: string,
  gender: Gender,
  opts: { lunar?: boolean; leap?: boolean } = {}
): EvalCase {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(datetime);
  if (!m) throw new Error(`Sai định dạng thời gian ca ${n}: ${datetime}`);
  const [, y, mo, d, h, mi] = m.map(Number);
  return {
    id: `case-${String(n).padStart(3, "0")}`,
    label,
    tags,
    input: {
      year: y,
      month: mo,
      day: d,
      hour: h,
      minute: mi,
      gender,
      isLunar: opts.lunar ?? false,
      isLeapMonth: opts.leap ?? false,
    },
  };
}

export const EVAL_CASES: EvalCase[] = [
  // Lập Xuân: trụ năm Bát Tự đổi theo Tiết Khí
  c(1, "Trước Lập Xuân 2024", ["lap-xuan"], "2024-02-04 08:00", "male"),
  c(2, "Sau Lập Xuân 2024", ["lap-xuan"], "2024-02-04 20:00", "male"),
  c(3, "Trước Lập Xuân 2000", ["lap-xuan"], "2000-02-04 12:00", "female"),
  c(4, "Sau Lập Xuân 2000", ["lap-xuan"], "2000-02-05 06:00", "female"),
  c(5, "Trước Lập Xuân 1990", ["lap-xuan"], "1990-02-03 22:00", "male"),
  c(6, "Sau Lập Xuân 1990", ["lap-xuan"], "1990-02-04 15:00", "male"),

  // Tiết giao tháng
  c(7, "Trước Kinh Trập 2021", ["tiet-khi"], "2021-03-05 06:00", "female"),
  c(8, "Sau Kinh Trập 2021", ["tiet-khi"], "2021-03-05 18:00", "female"),
  c(9, "Trước Mang Chủng 1999", ["tiet-khi"], "1999-06-06 02:00", "male"),
  c(10, "Sau Mang Chủng 1999", ["tiet-khi"], "1999-06-06 14:00", "male"),
  c(11, "Trước Đại Tuyết 2010", ["tiet-khi"], "2010-12-07 08:00", "female"),
  c(12, "Sau Đại Tuyết 2010", ["tiet-khi"], "2010-12-07 20:00", "female"),

  // Khoảng giữa Lập Xuân và Tết: Bát Tự năm mới, Tử Vi năm cũ
  c(13, "Giữa Lập Xuân và Tết 2024 (ca chuẩn)", ["tet-gap"], "2024-02-05 12:00", "female"),
  c(14, "Giữa Lập Xuân và Tết 2018", ["tet-gap"], "2018-02-10 09:00", "male"),
  c(15, "Tết trước Lập Xuân 2023 (Tết 22/01)", ["tet-gap"], "2023-01-28 10:00", "female"),
  c(16, "Giữa Lập Xuân và Tết 2002", ["tet-gap"], "2002-02-08 16:00", "male"),

  // Dạ Tý 23:00–23:59 (đổi ngày) và Tảo Tý 00:00–00:59
  c(17, "Dạ Tý ca chuẩn 1987-11-18 23:30", ["da-ty"], "1987-11-18 23:30", "male"),
  c(18, "Dạ Tý 1998-05-20 23:30", ["da-ty"], "1998-05-20 23:30", "male"),
  c(19, "Dạ Tý 1993-08-11 23:30", ["da-ty"], "1993-08-11 23:30", "male"),
  c(20, "Dạ Tý 23:00 đúng", ["da-ty"], "2005-09-09 23:00", "female"),
  c(21, "Dạ Tý 23:59 cuối tháng 2 năm không nhuận", ["da-ty", "bien-gio"], "2019-02-28 23:59", "female"),
  c(22, "Dạ Tý ngày nhuận 29/02", ["da-ty"], "2020-02-29 23:30", "male"),
  c(23, "Dạ Tý giao thừa dương lịch", ["da-ty", "bien-nam"], "1999-12-31 23:30", "female"),
  c(24, "Tảo Tý 00:30 cùng ngày với ca 18", ["tao-ty"], "1998-05-21 00:30", "male"),
  c(25, "Tảo Tý 00:00 đúng", ["tao-ty"], "2011-11-11 00:00", "female"),
  c(26, "Ranh 22:59 Hợi trước Dạ Tý", ["bien-gio"], "2005-09-09 22:59", "female"),

  // Nhập Âm lịch và tháng nhuận
  c(27, "Âm lịch nhuận tháng 2/2023", ["am-lich", "thang-nhuan"], "2023-02-15 09:00", "female", { lunar: true, leap: true }),
  c(28, "Âm lịch tháng 2 thường 2023", ["am-lich"], "2023-02-15 09:00", "female", { lunar: true }),
  c(29, "Âm lịch nhuận tháng 4/2020", ["am-lich", "thang-nhuan"], "2020-04-10 14:00", "male", { lunar: true, leap: true }),
  c(30, "Âm lịch nhuận tháng 6/2017", ["am-lich", "thang-nhuan"], "2017-06-01 07:30", "female", { lunar: true, leap: true }),
  c(31, "Âm lịch nhuận tháng 9/2014", ["am-lich", "thang-nhuan"], "2014-09-20 19:00", "male", { lunar: true, leap: true }),
  c(32, "Âm lịch nhuận tháng 7/2006", ["am-lich", "thang-nhuan"], "2006-07-15 11:00", "female", { lunar: true, leap: true }),
  c(33, "Âm lịch nhuận tháng 8/1995", ["am-lich", "thang-nhuan"], "1995-08-15 03:00", "male", { lunar: true, leap: true }),
  c(34, "Âm lịch mùng 1 Tết 1990", ["am-lich"], "1990-01-01 00:10", "female", { lunar: true }),
  c(35, "Âm lịch 30 tháng Chạp 2019", ["am-lich", "bien-nam"], "2019-12-30 21:00", "male", { lunar: true }),

  // Ranh giới giờ (12 canh giờ)
  c(36, "Ranh 00:59 Tý → Sửu", ["bien-gio"], "1996-04-14 00:59", "female"),
  c(37, "Ranh 01:00 Sửu", ["bien-gio"], "1996-04-14 01:00", "female"),
  c(38, "Ranh 10:59 Tỵ → Ngọ", ["bien-gio"], "1984-07-22 10:59", "male"),
  c(39, "Ranh 11:00 Ngọ", ["bien-gio"], "1984-07-22 11:00", "male"),
  c(40, "Ranh 16:59 Thân → Dậu", ["bien-gio"], "2008-08-08 16:59", "female"),
  c(41, "Ranh 17:00 Dậu", ["bien-gio"], "2008-08-08 17:00", "female"),

  // Biên năm rộng
  c(42, "Năm 1901", ["bien-nam"], "1901-06-15 12:00", "male"),
  c(43, "Năm 1925", ["bien-nam"], "1925-10-01 06:00", "female"),
  c(44, "Năm 1950", ["bien-nam"], "1950-03-21 18:00", "male"),
  c(45, "Năm 2049", ["bien-nam"], "2049-11-30 04:00", "female"),
  c(46, "Năm 2050", ["bien-nam"], "2050-01-15 13:00", "male"),
  c(47, "Năm 2099", ["bien-nam"], "2099-08-08 08:08", "female"),

  // Cặp giới tính cùng thời điểm (Đại Vận thuận/nghịch, Đại hạn)
  c(48, "Ca chuẩn 1995-08-15 nam", ["gioi-tinh"], "1995-08-15 10:30", "male"),
  c(49, "Ca chuẩn 1995-08-15 nữ", ["gioi-tinh"], "1995-08-15 10:30", "female"),
  c(50, "Năm Dương 1988 nam", ["gioi-tinh"], "1988-12-01 15:00", "male"),
  c(51, "Năm Dương 1988 nữ", ["gioi-tinh"], "1988-12-01 15:00", "female"),
  c(52, "Năm Âm 1977 nam", ["gioi-tinh"], "1977-05-05 05:05", "male"),
  c(53, "Năm Âm 1977 nữ", ["gioi-tinh"], "1977-05-05 05:05", "female"),

  // Phổ thông: đa dạng Cục, Mệnh, tương tác Địa Chi
  c(54, "Phổ thông 1962", ["pho-thong"], "1962-09-25 07:15", "male"),
  c(55, "Phổ thông 1970", ["pho-thong"], "1970-01-20 21:45", "female"),
  c(56, "Phổ thông 1981", ["pho-thong"], "1981-11-03 13:20", "male"),
  c(57, "Phổ thông 1992", ["pho-thong"], "1992-04-04 04:04", "female"),
  c(58, "Phổ thông 2003", ["pho-thong"], "2003-07-17 19:30", "male"),
  c(59, "Phổ thông 2015", ["pho-thong"], "2015-10-10 09:50", "female"),
  c(60, "Phổ thông 2026", ["pho-thong"], "2026-03-08 15:40", "male"),
];
