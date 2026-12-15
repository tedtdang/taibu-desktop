const FRIENDLY_MODEL_NAMES: Record<string, string> = {
  "google/gemma-4-31b-it:free": "Gemma 4 31B (miễn phí)",
  "nvidia/nemotron-3-ultra-550b-a55b:free": "Nemotron 3 Ultra (miễn phí)",
};

const GEMINI_RE = /^gemini-(\d+(?:\.\d+)?)-(flash|pro)(-lite)?$/;

export function formatModelName(modelId: string): string {
  const trimmed = modelId.trim();
  const known = FRIENDLY_MODEL_NAMES[trimmed];
  if (known) return known;
  const gemini = GEMINI_RE.exec(trimmed);
  if (gemini) {
    const [, version, tier, lite] = gemini;
    return `Gemini ${version} ${tier === "pro" ? "Pro" : "Flash"}${lite ? " Lite" : ""}`;
  }
  return trimmed;
}
