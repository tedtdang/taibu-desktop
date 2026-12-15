import type { AiEvalFinding } from "./aiOutputEval";

export function selectDisplayFindings(
  findings: AiEvalFinding[] | undefined
): AiEvalFinding[] {
  if (!findings || findings.length === 0) return [];
  return findings.filter(
    (f) => f.severity === "error" || f.code === "NO_FACT_CITATION"
  );
}
