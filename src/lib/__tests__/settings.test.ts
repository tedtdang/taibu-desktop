import { describe, expect, it } from "vitest";
import { DEFAULT_PROXY_MODEL, DEFAULT_PROXY_URL, DEFAULT_SETTINGS, migrateSettings } from "../tauriApi";

describe("migrateSettings (Gemini mặc định qua proxy)", () => {
  it("new installs default to Gemini through the built-in proxy", () => {
    expect(DEFAULT_SETTINGS.model).toBe("gemini-3.6-flash");
    expect(migrateSettings(null)).toEqual(DEFAULT_SETTINGS);
  });

  it("moves users still on the old proxy default to Gemini", () => {
    const s = migrateSettings({ provider: "openrouter", baseUrl: `${DEFAULT_PROXY_URL}/`, model: "google/gemma-4-31b-it:free" });
    expect(s.model).toBe(DEFAULT_PROXY_MODEL);
  });

  it("keeps any model the user picked deliberately, or any non-proxy setup", () => {
    expect(migrateSettings({ baseUrl: DEFAULT_PROXY_URL, model: "nvidia/nemotron-3-ultra-550b-a55b:free" }).model).toBe(
      "nvidia/nemotron-3-ultra-550b-a55b:free"
    );
    expect(
      migrateSettings({ provider: "openrouter", baseUrl: "https://openrouter.ai/api/v1", apiKey: "k", model: "google/gemma-4-31b-it:free" }).model
    ).toBe("google/gemma-4-31b-it:free");
  });
});
