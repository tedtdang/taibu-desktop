import {
  BRANCH_VI,
  BRIGHTNESS_VI,
  LIFE_STAGE_VI,
  MUTAGEN_VI,
  NA_YIN_VI,
  PALACE_VI,
  SOLAR_TERM_VI,
  STAR_VI,
  STEM_VI,
  TEN_GOD_VI,
} from "./translations";

const GENERAL_TERMS: Record<string, string> = {
  不动产: "bất động sản",
  不動產: "bất động sản",
  贵人: "quý nhân",
  貴人: "quý nhân",
  格局: "cách cục",
  用神: "Dụng Thần",
  喜神: "Hỷ Thần",
  忌神: "Kỵ Thần",
  调候: "Điều Hậu",
  調候: "Điều Hậu",
  通关: "Thông Quan",
  通關: "Thông Quan",
  天干: "Thiên Can",
  地支: "Địa Chi",
  藏干: "Tàng Can",
  十神: "Thập Thần",
  五行: "Ngũ Hành",
  大运: "Đại Vận",
  大運: "Đại Vận",
  三合: "Tam Hợp",
  六合: "Lục Hợp",
  六冲: "Lục Xung",
  六沖: "Lục Xung",
  三刑: "Tam Hình",
  印绶: "ấn thụ",
  印綬: "ấn thụ",
  财库: "tài khố",
  財庫: "tài khố",
  成熟: "thành thục",
  透出: "thấu xuất",
  透干: "thấu can",
  透: "thấu",
  格: "cách",
  贵: "quý",
  貴: "quý",
  库: "khố",
  庫: "khố",
  财: "tài",
  財: "tài",
  官: "quan",
  印: "ấn",
  绶: "thụ",
  綬: "thụ",
  护: "hộ",
  護: "hộ",
  问: "vấn",
  問: "vấn",
  为: "vi",
  為: "vi",
  熟: "thục",
  吉: "cát",
  凶: "hung",
  弱: "nhược",
  强: "cường",
  強: "cường",
  气: "khí",
  氣: "khí",
  冲: "xung",
  沖: "xung",
  合: "hợp",
  刑: "hình",
  命: "mệnh",
  身: "thân",
  宫: "cung",
  宮: "cung",
  星: "tinh",
  运: "vận",
  運: "vận",
  神: "thần",
  金: "Kim",
  木: "Mộc",
  水: "Thủy",
  火: "Hỏa",
  土: "Thổ",
};

const DICTIONARY: Record<string, string> = {
  ...BRIGHTNESS_VI,
  ...MUTAGEN_VI,
  ...LIFE_STAGE_VI,
  ...SOLAR_TERM_VI,
  ...NA_YIN_VI,
  ...STAR_VI,
  ...PALACE_VI,
  ...TEN_GOD_VI,
  ...GENERAL_TERMS,
  ...BRANCH_VI,
  ...STEM_VI,
};

const KEYS = Object.keys(DICTIONARY)
  .filter((k) => /[㐀-鿿]/u.test(k))
  .sort((a, b) => b.length - a.length);
const TERM_RE = new RegExp(KEYS.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "gu");
const WORDISH = /[\p{L}\p{N})\]]/u;
const CJK_CHAR = /[\u3400-\u9fff]/u;

export interface SanitizeResult {
  text: string;
  replaced: number;
}

export function sanitizeHanViet(input: string): SanitizeResult {
  let replaced = 0;
  const text = input.replace(TERM_RE, (match, offset: number, whole: string) => {
    replaced += 1;
    const vi = DICTIONARY[match];
    const before = whole[offset - 1] ?? "";
    const after = whole[offset + match.length] ?? "";
    const lead = WORDISH.test(before) && !CJK_CHAR.test(before) ? " " : "";
    const trail = /[\p{L}\p{N}(]/u.test(after) ? " " : "";
    return `${lead}${vi}${trail}`;
  });
  return { text, replaced };
}
