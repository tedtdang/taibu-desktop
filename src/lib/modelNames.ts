const FRIENDLY_MODEL_NAMES: Record<string, string> = {
  "gemini-3.6-flash": "Gemini 3.6 Flash",
  "google/gemma-4-31b-it:free": "Gemma 4 31B (miễn phí)",
  "nvidia/nemotron-3-ultra-550b-a55b:free": "Nemotron 3 Ultra (miễn phí)",
};

export function formatModelName(modelId: string): string {
  const trimmed = modelId.trim();
  return FRIENDLY_MODEL_NAMES[trimmed] ?? trimmed;
}
