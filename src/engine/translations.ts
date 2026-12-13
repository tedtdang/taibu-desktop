import type { ElementName } from "../types/chart";

export const STEM_VI: Record<string, string> = {
  甲: "Giáp",
  乙: "Ất",
  丙: "Bính",
  丁: "Đinh",
  戊: "Mậu",
  己: "Kỷ",
  庚: "Canh",
  辛: "Tân",
  壬: "Nhâm",
  癸: "Quý",
};

export const BRANCH_VI: Record<string, string> = {
  子: "Tý",
  丑: "Sửu",
  寅: "Dần",
  卯: "Mão",
  辰: "Thìn",
  巳: "Tỵ",
  午: "Ngọ",
  未: "Mùi",
  申: "Thân",
  酉: "Dậu",
  戌: "Tuất",
  亥: "Hợi",
};

export const STEM_ELEMENT: Record<string, ElementName> = {
  甲: "Mộc",
  乙: "Mộc",
  丙: "Hỏa",
  丁: "Hỏa",
  戊: "Thổ",
  己: "Thổ",
  庚: "Kim",
  辛: "Kim",
  壬: "Thủy",
  癸: "Thủy",
};

export const BRANCH_ELEMENT: Record<string, ElementName> = {
  子: "Thủy",
  丑: "Thổ",
  寅: "Mộc",
  卯: "Mộc",
  辰: "Thổ",
  巳: "Hỏa",
  午: "Hỏa",
  未: "Thổ",
  申: "Kim",
  酉: "Kim",
  戌: "Thổ",
  亥: "Thủy",
};

export const TEN_GOD_VI: Record<string, string> = {
  比肩: "Tỷ Kiên",
  劫财: "Kiếp Tài",
  食神: "Thực Thần",
  伤官: "Thương Quan",
  偏财: "Thiên Tài",
  正财: "Chính Tài",
  七杀: "Thất Sát",
  正官: "Chính Quan",
  偏印: "Thiên Ấn",
  正印: "Chính Ấn",
  日主: "Nhật Chủ",
};

export const LIFE_STAGE_VI: Record<string, string> = {
  长生: "Trường Sinh",
  沐浴: "Mộc Dục",
  冠带: "Quan Đới",
  临官: "Lâm Quan",
  帝旺: "Đế Vượng",
  衰: "Suy",
  病: "Bệnh",
  死: "Tử",
  墓: "Mộ",
  绝: "Tuyệt",
  胎: "Thai",
  养: "Dưỡng",
};

export const PALACE_VI: Record<string, string> = {
  命宫: "Mệnh",
  兄弟: "Huynh Đệ",
  夫妻: "Phu Thê",
  子女: "Tử Tức",
  财帛: "Tài Bạch",
  疾厄: "Tật Ách",
  迁移: "Thiên Di",
  仆役: "Nô Bộc",
  交友: "Nô Bộc",
  官禄: "Quan Lộc",
  田宅: "Điền Trạch",
  福德: "Phúc Đức",
  父母: "Phụ Mẫu",
  身宫: "Thân",
  大限: "Đại Hạn",
  童限: "Đồng Hạn",
  小限: "Tiểu Hạn",
  流年: "Lưu Niên",
};

export const BRIGHTNESS_VI: Record<string, string> = {
  庙: "Miếu",
  旺: "Vượng",
  得: "Đắc",
  利: "Lợi",
  平: "Bình",
  不: "Bất",
  陷: "Hãm",
};

export const MUTAGEN_VI: Record<string, "Lộc" | "Quyền" | "Khoa" | "Kỵ"> = {
  禄: "Lộc",
  权: "Quyền",
  科: "Khoa",
  忌: "Kỵ",
};

export const STAR_VI: Record<string, string> = {
  紫微: "Tử Vi",
  天机: "Thiên Cơ",
  太阳: "Thái Dương",
  武曲: "Vũ Khúc",
  天同: "Thiên Đồng",
  廉贞: "Liêm Trinh",
  天府: "Thiên Phủ",
  太阴: "Thái Âm",
  贪狼: "Tham Lang",
  巨门: "Cự Môn",
  天相: "Thiên Tướng",
  天梁: "Thiên Lương",
  七杀: "Thất Sát",
  破军: "Phá Quân",
  文昌: "Văn Xương",
  文曲: "Văn Khúc",
  左辅: "Tả Phụ",
  右弼: "Hữu Bật",
  天魁: "Thiên Khôi",
  天钺: "Thiên Việt",
  禄存: "Lộc Tồn",
  天马: "Thiên Mã",
  擎羊: "Kình Dương",
  陀罗: "Đà La",
  火星: "Hỏa Tinh",
  铃星: "Linh Tinh",
  地空: "Địa Không",
  地劫: "Địa Kiếp",
  红鸾: "Hồng Loan",
  天喜: "Thiên Hỷ",
  天姚: "Thiên Diêu",
  咸池: "Hàm Trì",
  孤辰: "Cô Thần",
  寡宿: "Quả Tú",
  天刑: "Thiên Hình",
  天哭: "Thiên Khốc",
  天虚: "Thiên Hư",
  龙池: "Long Trì",
  凤阁: "Phượng Các",
  华盖: "Hoa Cái",
  天德: "Thiên Đức",
  月德: "Nguyệt Đức",
  解神: "Giải Thần",
  天巫: "Thiên Vu",
  阴煞: "Âm Sát",
  蜚廉: "Phi Liêm",
  破碎: "Phá Toái",
  天空: "Thiên Không",
  旬空: "Tuần Không",
  截空: "Triệt Không",
  截路: "Triệt Lộ",
  台辅: "Thai Phụ",
  封诰: "Phong Cáo",
  三台: "Tam Thai",
  八座: "Bát Tọa",
  恩光: "Ân Quang",
  天贵: "Thiên Quý",
  天官: "Thiên Quan",
  天福: "Thiên Phúc",
  天才: "Thiên Tài",
  天寿: "Thiên Thọ",
  天伤: "Thiên Thương",
  天使: "Thiên Sứ",
  天厨: "Thiên Trù",
  博士: "Bác Sĩ",
  力士: "Lực Sĩ",
  青龙: "Thanh Long",
  小耗: "Tiểu Hao",
  将军: "Tướng Quân",
  奏书: "Tấu Thư",
  喜神: "Hỷ Thần",
  病符: "Bệnh Phù",
  大耗: "Đại Hao",
  伏兵: "Phục Binh",
  官府: "Quan Phủ",
  天月: "Thiên Nguyệt",
  年解: "Niên Giải",
  月解: "Nguyệt Giải",
  将星: "Tướng Tinh",
  攀鞍: "Phan Án",
  岁驿: "Tuế Dịch",
  息神: "Tức Thần",
  劫煞: "Kiếp Sát",
  灾煞: "Tai Sát",
  天煞: "Thiên Sát",
  指背: "Chỉ Bối",
  月煞: "Nguyệt Sát",
  亡神: "Vong Thần",
  空亡: "Không Vong",
};

export const SOLAR_TERM_VI: Record<string, string> = {
  立春: "Lập Xuân",
  雨水: "Vũ Thủy",
  惊蛰: "Kinh Trập",
  春分: "Xuân Phân",
  清明: "Thanh Minh",
  谷雨: "Cốc Vũ",
  立夏: "Lập Hạ",
  小满: "Tiểu Mãn",
  芒种: "Mang Chủng",
  夏至: "Hạ Chí",
  小暑: "Tiểu Thử",
  大暑: "Đại Thử",
  立秋: "Lập Thu",
  处暑: "Xử Thử",
  白露: "Bạch Lộ",
  秋分: "Thu Phân",
  寒露: "Hàn Lộ",
  霜降: "Sương Giáng",
  立冬: "Lập Đông",
  小雪: "Tiểu Tuyết",
  大雪: "Đại Tuyết",
  冬至: "Đông Chí",
  小寒: "Tiểu Hàn",
  大寒: "Đại Hàn",
};

export function translateSolarTerm(name: string): string {
  return SOLAR_TERM_VI[name] ?? name;
}

export const NA_YIN_VI: Record<string, string> = {
  海中金: "Hải Trung Kim",
  炉中火: "Lư Trung Hỏa",
  大林木: "Đại Lâm Mộc",
  路旁土: "Lộ Bàng Thổ",
  剑锋金: "Kiếm Phong Kim",
  山头火: "Sơn Đầu Hỏa",
  涧下水: "Giản Hạ Thủy",
  城头土: "Thành Đầu Thổ",
  白蜡金: "Bạch Lạp Kim",
  杨柳木: "Dương Liễu Mộc",
  泉中水: "Tuyền Trung Thủy",
  屋上土: "Ốc Thượng Thổ",
  霹雳火: "Tích Lịch Hỏa",
  松柏木: "Tùng Bách Mộc",
  长流水: "Trường Lưu Thủy",
  沙中金: "Sa Trung Kim",
  山下火: "Sơn Hạ Hỏa",
  平地木: "Bình Địa Mộc",
  壁上土: "Bích Thượng Thổ",
  金箔金: "Kim Bạch Kim",
  覆灯火: "Phúc Đăng Hỏa",
  天河水: "Thiên Hà Thủy",
  大驿土: "Đại Trạch Thổ",
  钗钏金: "Thoa Xuyến Kim",
  桑柘木: "Tang Đố Mộc",
  大溪水: "Đại Khê Thủy",
  沙中土: "Sa Trung Thổ",
  天上火: "Thiên Thượng Hỏa",
  石榴木: "Thạch Lựu Mộc",
  大海水: "Đại Hải Thủy",
};

export function translateNaYin(name: string): string {
  return NA_YIN_VI[name] ?? name;
}

export function translateGanZhi(gz: string): string {
  if (!gz || gz.length < 2) return gz;
  const s = STEM_VI[gz[0]] ?? gz[0];
  const b = BRANCH_VI[gz[1]] ?? gz[1];
  return `${s} ${b}`;
}

export function translateStar(name: string): string {
  return STAR_VI[name] ?? name;
}

export function translatePalace(name: string): string {
  return PALACE_VI[name] ?? name;
}

export function translateTenGod(name: string): string {
  return TEN_GOD_VI[name] ?? name;
}

export function translateLifeStage(name: string): string {
  return LIFE_STAGE_VI[name] ?? name;
}
