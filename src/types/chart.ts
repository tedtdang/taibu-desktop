import type { AiEvalFinding } from "../engine/aiOutputEval";

export type Gender = "male" | "female";

export interface BirthInput {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  gender: Gender;
  isLunar: boolean;
  isLeapMonth: boolean;
}

export interface Profile {
  id: string;
  name: string;
  birth: BirthInput;
  gmt?: string;
  note?: string;
  createdAt: string;
}

export type ElementName = "Kim" | "Mộc" | "Thủy" | "Hỏa" | "Thổ";

export interface BaziPillar {
  label: "Năm" | "Tháng" | "Ngày" | "Giờ";
  stem: string;
  branch: string;
  stemBranch: string;
  stemElement: ElementName;
  branchElement: ElementName;
  stemTenGod: string;
  hiddenStems: Array<{ stem: string; tenGod: string; element: ElementName }>;
  naYin: string;
  lifeStage: string;
}

export interface BaziDayunItem {
  index: number;
  startAge: number;
  startYear: number;
  endYear: number;
  stemBranch: string;
  stemTenGod: string;
}

export interface BaziChart {
  solarDateText: string;
  lunarDateText: string;
  solarTermText: string;
  dayMaster: string;
  dayMasterElement: ElementName;
  pillars: [BaziPillar, BaziPillar, BaziPillar, BaziPillar];
  elementCounts: Record<ElementName, number>;
  weightedElementCounts: Record<ElementName, number>;
  yearlyYear: number;
  yearlyGanZhi: string;
  dayun: BaziDayunItem[];
  startAgeText: string;
}

export interface ZiweiStar {
  name: string;
  type: "major" | "minor" | "adjective";
  brightness?: string;
  mutagen?: "Lộc" | "Quyền" | "Khoa" | "Kỵ";
}

export interface ZiweiPalace {
  index: number;
  name: string;
  isBodyPalace: boolean;
  heavenlyStem: string;
  earthlyBranch: string;
  majorStars: ZiweiStar[];
  minorStars: ZiweiStar[];
  adjectiveStars: ZiweiStar[];
  decadalRange: [number, number];
  ages: number[];
  changsheng12: string;
  hasTuan: boolean;
  hasTriet: boolean;
  thaiTueStar: string;
  element: ElementName;
  phiHoa: ZiweiFlyingMutagen[];
}

export interface ZiweiFlyingMutagen {
  mutagen: "Lộc" | "Quyền" | "Khoa" | "Kỵ";
  star: string;
  toPalace: string;
  isSelf: boolean;
}

export interface ZiweiHoroscopeInfo {
  yearlyYear: number;
  yearlyAge: number;
  yearlyHeavenlyStem: string;
  yearlyEarthlyBranch: string;
  yearlyPalaceName: string;
  decadalName: string;
  decadalPalaceName: string;
}

export interface ZiweiChart {
  solarDateText: string;
  lunarDateText: string;
  timeName: string;
  timeRange: string;
  fiveElementsClass: string;
  cucElement: ElementName;
  yearGanZhi: string;
  menhNaYin: string;
  menhElement: ElementName;
  soulStar: string;
  bodyStar: string;
  soulPalaceName: string;
  bodyPalaceName: string;
  tuanBranches: [string, string];
  trietBranches: [string, string];
  palaces: ZiweiPalace[];
  horoscope?: ZiweiHoroscopeInfo;
}

export type AiProvider = "openai" | "gemini" | "anthropic" | "openrouter" | "a6api" | "custom";

export interface AppSettings {
  provider: AiProvider;
  baseUrl: string;
  model: string;
  apiKey: string;
  systemPrompt: string;
  customKnowledge?: string;
  knowledgeMode?: "legacy" | "structured";
  audience?: "expert" | "layperson";
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  apiContent?: string;
  createdAt: string;
  evalFindings?: AiEvalFinding[];
  servedBy?: string;
}
