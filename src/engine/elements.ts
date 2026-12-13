import type { ElementName } from "../types/chart";

const CYCLE: ElementName[] = ["Mộc", "Hỏa", "Thổ", "Kim", "Thủy"];

export type ElementRelation = "đồng hành" | "sinh" | "được sinh" | "khắc" | "bị khắc";

export function elementRelation(a: ElementName, b: ElementName): ElementRelation {
  const d = (CYCLE.indexOf(b) - CYCLE.indexOf(a) + 5) % 5;
  return (["đồng hành", "sinh", "khắc", "bị khắc", "được sinh"] as const)[d];
}

export function describeRelation(aLabel: string, a: ElementName, bLabel: string, b: ElementName): string {
  switch (elementRelation(a, b)) {
    case "đồng hành":
      return `${aLabel} và ${bLabel} đồng hành (${a})`;
    case "sinh":
      return `${aLabel} (${a}) sinh ${bLabel} (${b})`;
    case "được sinh":
      return `${bLabel} (${b}) sinh ${aLabel} (${a})`;
    case "khắc":
      return `${aLabel} (${a}) khắc ${bLabel} (${b})`;
    case "bị khắc":
      return `${bLabel} (${b}) khắc ${aLabel} (${a})`;
  }
}
