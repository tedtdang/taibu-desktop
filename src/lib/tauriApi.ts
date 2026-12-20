import { Channel, invoke } from "@tauri-apps/api/core";
import type { AppSettings, ChatMessage, Profile } from "../types/chart";
import { migrateProfile } from "./profileMigration";

export const isTauri = () =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const LS_PROFILES = "taibu_profiles_v1";
const LS_SETTINGS = "taibu_settings_v1";
const LS_CHAT_PREFIX = "taibu_chat_v1_";

export const DEFAULT_SYSTEM_PROMPT = `Bạn là chuyên gia Tử Vi Đẩu Số và Bát Tự (Tứ Trụ) nhiều kinh nghiệm, am hiểu sâu sắc cả hai hệ thống và biết cách đối chiếu bổ trợ lẫn nhau.
- Luôn dựa chính xác vào dữ liệu lá số đã được tính toán sẵn trong ngữ cảnh (không tự suy đoán lại Can Chi hay vị trí sao).
- Luận giải bằng tiếng Việt rõ ràng, mạch lạc, có cấu trúc (Tổng quan, Điểm mạnh/Cát tinh, Thách thức/Sát tinh, Lời khuyên thực tế).
- Giữ thái độ khách quan, mang tính tham khảo và định hướng tích cực.`;

export const DEFAULT_PROXY_URL = "https://taibu-proxy.dtnghia1987.workers.dev";
export const DEFAULT_PROXY_MODEL = "gemini-3.6-flash";
export const LEGACY_PROXY_MODELS = ["google/gemma-4-31b-it:free"];

export const DEFAULT_SETTINGS: AppSettings = {
  provider: "openrouter",
  baseUrl: DEFAULT_PROXY_URL,
  model: DEFAULT_PROXY_MODEL,
  apiKey: "",
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  customKnowledge: "",
  audience: "expert",
};

export function isBuiltInProxy(settings: AppSettings): boolean {
  return settings.baseUrl.trim().replace(/\/+$/, "") === DEFAULT_PROXY_URL;
}

export async function loadDynamicKnowledge(): Promise<string> {
  try {
    const resp = await fetch("./knowledge.md", { cache: "no-cache" });
    if (!resp.ok) return "";
    return (await resp.text()).trim();
  } catch {
    return "";
  }
}

export async function loadProfiles(): Promise<Profile[]> {
  if (!isTauri()) {
    const raw = localStorage.getItem(LS_PROFILES);
    const parsed = raw ? (JSON.parse(raw) as Profile[]) : [];
    return Array.isArray(parsed) ? parsed.map(migrateProfile) : [];
  }
  const res = await invoke<Profile[]>("load_profiles");
  return Array.isArray(res) ? res.map(migrateProfile) : [];
}

export async function saveProfiles(profiles: Profile[]): Promise<void> {
  if (!isTauri()) {
    localStorage.setItem(LS_PROFILES, JSON.stringify(profiles));
    return;
  }
  await invoke("save_profiles", { profiles });
}

export function migrateSettings(saved: Partial<AppSettings> | null | undefined): AppSettings {
  const merged: AppSettings = { ...DEFAULT_SETTINGS, ...(saved ?? {}) };
  if (isBuiltInProxy(merged) && LEGACY_PROXY_MODELS.includes(merged.model.trim())) {
    return { ...merged, model: DEFAULT_PROXY_MODEL };
  }
  return merged;
}

export async function loadSettings(): Promise<AppSettings> {
  if (!isTauri()) {
    const raw = localStorage.getItem(LS_SETTINGS);
    return migrateSettings(raw ? (JSON.parse(raw) as Partial<AppSettings>) : null);
  }
  const res = await invoke<Partial<AppSettings> | null>("load_settings");
  return migrateSettings(res);
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  if (!isTauri()) {
    localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
    return;
  }
  await invoke("save_settings", { settings });
}

export async function loadChatHistory(profileId: string): Promise<ChatMessage[]> {
  if (!isTauri()) {
    const raw = localStorage.getItem(LS_CHAT_PREFIX + profileId);
    return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
  }
  const res = await invoke<ChatMessage[]>("load_chat_history", { profileId });
  return Array.isArray(res) ? res : [];
}

export async function saveChatHistory(
  profileId: string,
  messages: ChatMessage[]
): Promise<void> {
  if (!isTauri()) {
    localStorage.setItem(LS_CHAT_PREFIX + profileId, JSON.stringify(messages));
    return;
  }
  await invoke("save_chat_history", { profileId, messages });
}

export async function fetchAvailableModels(params: {
  provider: AppSettings["provider"];
  baseUrl: string;
  apiKey: string;
}): Promise<string[]> {
  if (isTauri()) {
    return invoke<string[]>("list_provider_models", {
      provider: params.provider,
      baseUrl: params.baseUrl,
      apiKey: params.apiKey,
    });
  }

  const key = params.apiKey.trim();
  const base = params.baseUrl.trim().replace(/\/+$/, "");
  const usingProxy = base === DEFAULT_PROXY_URL;
  if (!key && !usingProxy) {
    throw new Error("Vui lòng nhập API Key trước khi tải danh sách model.");
  }

  let resp: Response;
  if (params.provider === "gemini") {
    resp = await fetch(`${base}/models?key=${encodeURIComponent(key)}`);
  } else if (params.provider === "anthropic") {
    resp = await fetch(`${base}/models`, {
      headers: {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
    });
  } else {
    const headers: Record<string, string> = {};
    if (key) headers.Authorization = `Bearer ${key}`;
    resp = await fetch(`${base}/models`, { headers });
  }

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`API trả về lỗi HTTP ${resp.status}: ${text}`);
  }

  const json = (await resp.json()) as Record<string, unknown>;
  let models: string[] = [];
  if (params.provider === "gemini") {
    const arr = (json.models as Array<{ name?: string; supportedGenerationMethods?: string[] }>) ?? [];
    models = arr
      .filter((m) => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes("generateContent"))
      .map((m) => (m.name ?? "").replace(/^models\//, ""))
      .filter(Boolean);
    models.sort((a, b) => {
      const rank = (s: string) =>
        s.startsWith("gemini-") && s.includes("flash")
          ? 0
          : s.startsWith("gemini-") && s.includes("pro")
            ? 1
            : s.startsWith("gemini-")
              ? 2
              : 3;
      return rank(a) - rank(b) || a.localeCompare(b);
    });
  } else {
    const arr = (json.data as Array<{ id?: string }>) ?? [];
    models = arr.map((m) => m.id ?? "").filter(Boolean);
    if (params.provider === "openrouter" || base.includes("openrouter.ai")) {
      models.sort((a, b) => {
        const af = a.endsWith(":free") ? 0 : 1;
        const bf = b.endsWith(":free") ? 0 : 1;
        return af - bf || a.localeCompare(b);
      });
    } else {
      models.sort();
    }
  }
  return models;
}

type AiStreamEvent =
  | { event: "model"; data: string }
  | { event: "chunk"; data: string }
  | { event: "done" }
  | { event: "error"; data: string };

function extractSseDeltaWeb(provider: AppSettings["provider"], line: string): string | null {
  if (!line.startsWith("data:")) return null;
  const payload = line.slice(5).trim();
  if (!payload || payload === "[DONE]") return null;
  try {
    const json = JSON.parse(payload) as Record<string, unknown>;
    if (provider === "gemini") {
      const candidates = json.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
      return candidates?.[0]?.content?.parts?.[0]?.text ?? null;
    }
    if (provider === "anthropic") {
      if (json.type === "content_block_delta") {
        const delta = json.delta as { text?: string } | undefined;
        return delta?.text ?? null;
      }
      return null;
    }
    const choices = json.choices as Array<{ delta?: { content?: string } }> | undefined;
    return choices?.[0]?.delta?.content ?? null;
  } catch {
    return null;
  }
}

export async function streamAiChat(params: {
  settings: AppSettings;
  systemPrompt: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  onModel?: (model: string) => void;
  onChunk: (text: string) => void;
  onDone: () => void;
  onError: (err: string) => void;
}): Promise<void> {
  if (!isTauri()) {
    const key = params.settings.apiKey.trim();
    const base = params.settings.baseUrl.trim().replace(/\/+$/, "");
    const usingProxy = base === DEFAULT_PROXY_URL;
    if (!key && !usingProxy) {
      params.onError("Chưa nhập API Key.");
      return;
    }
    const provider = params.settings.provider;

    let url = "";
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    let body: unknown;

    if (provider === "gemini") {
      const modelName = params.settings.model.trim().replace(/^models\//, "");
      if (!modelName) {
        params.onError("Tên model Gemini không được để trống.");
        return;
      }
      url = `${base}/models/${modelName}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`;
      body = {
        system_instruction: { parts: [{ text: params.systemPrompt }] },
        contents: params.messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
      };
    } else if (provider === "anthropic") {
      url = `${base}/messages`;
      headers["x-api-key"] = key;
      headers["anthropic-version"] = "2023-06-01";
      headers["anthropic-dangerous-direct-browser-access"] = "true";
      body = {
        model: params.settings.model.trim(),
        max_tokens: 4096,
        stream: true,
        system: params.systemPrompt,
        messages: params.messages,
      };
    } else {
      url = `${base}/chat/completions`;
      if (key) headers.Authorization = `Bearer ${key}`;
      body = {
        model: params.settings.model.trim(),
        stream: true,
        messages: [
          { role: "system", content: params.systemPrompt },
          ...params.messages,
        ],
      };
    }

    try {
      const resp = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
      if (!resp.ok) {
        const text = await resp.text();
        params.onError(`AI API trả về lỗi HTTP ${resp.status}: ${text}`);
        return;
      }
      if (!resp.body) {
        params.onError("Trình duyệt không hỗ trợ streaming response.");
        return;
      }

      const servedModel =
        resp.headers.get("X-Taibu-Model")?.trim() || params.settings.model.trim();
      if (servedModel) params.onModel?.(servedModel);

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let nlIndex = buffer.indexOf("\n");
        while (nlIndex !== -1) {
          const line = buffer.slice(0, nlIndex).trim();
          buffer = buffer.slice(nlIndex + 1);
          const delta = extractSseDeltaWeb(provider, line);
          if (delta) params.onChunk(delta);
          nlIndex = buffer.indexOf("\n");
        }
      }
      params.onDone();
    } catch (err) {
      params.onError(err instanceof Error ? err.message : String(err));
    }
    return;
  }

  const channel = new Channel<AiStreamEvent>();
  channel.onmessage = (msg) => {
    if (msg.event === "model") {
      params.onModel?.(msg.data);
    } else if (msg.event === "chunk") {
      params.onChunk(msg.data);
    } else if (msg.event === "done") {
      params.onDone();
    } else if (msg.event === "error") {
      params.onError(msg.data);
    }
  };

  try {
    await invoke("send_ai_chat", {
      request: {
        provider: params.settings.provider,
        baseUrl: params.settings.baseUrl,
        model: params.settings.model,
        apiKey: params.settings.apiKey,
        systemPrompt: params.systemPrompt,
        messages: params.messages,
      },
      onEvent: channel,
    });
  } catch (err) {
    params.onError(err instanceof Error ? err.message : String(err));
  }
}
