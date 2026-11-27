import { Channel, invoke } from "@tauri-apps/api/core";
import type { AppSettings, ChatMessage, Profile } from "../types/chart";

const isTauri = () =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const LS_PROFILES = "taibu_profiles_v1";
const LS_SETTINGS = "taibu_settings_v1";
const LS_CHAT_PREFIX = "taibu_chat_v1_";

export const DEFAULT_SYSTEM_PROMPT = `Bạn là chuyên gia Tử Vi Đẩu Số và Bát Tự (Tứ Trụ) nhiều kinh nghiệm, am hiểu sâu sắc cả hai hệ thống và biết cách đối chiếu bổ trợ lẫn nhau.
- Luôn dựa chính xác vào dữ liệu lá số đã được tính toán sẵn trong ngữ cảnh (không tự suy đoán lại Can Chi hay vị trí sao).
- Luận giải bằng tiếng Việt rõ ràng, mạch lạc, có cấu trúc (Tổng quan, Điểm mạnh/Cát tinh, Thách thức/Sát tinh, Lời khuyên thực tế).
- Giữ thái độ khách quan, mang tính tham khảo và định hướng tích cực.`;

export const DEFAULT_SETTINGS: AppSettings = {
  provider: "openai",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4o-mini",
  apiKey: "",
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
};

export async function loadProfiles(): Promise<Profile[]> {
  if (!isTauri()) {
    const raw = localStorage.getItem(LS_PROFILES);
    return raw ? (JSON.parse(raw) as Profile[]) : [];
  }
  const res = await invoke<Profile[]>("load_profiles");
  return Array.isArray(res) ? res : [];
}

export async function saveProfiles(profiles: Profile[]): Promise<void> {
  if (!isTauri()) {
    localStorage.setItem(LS_PROFILES, JSON.stringify(profiles));
    return;
  }
  await invoke("save_profiles", { profiles });
}

export async function loadSettings(): Promise<AppSettings> {
  if (!isTauri()) {
    const raw = localStorage.getItem(LS_SETTINGS);
    return raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) } : DEFAULT_SETTINGS;
  }
  const res = await invoke<Partial<AppSettings> | null>("load_settings");
  return res ? { ...DEFAULT_SETTINGS, ...res } : DEFAULT_SETTINGS;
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
  if (!isTauri()) {
    throw new Error("Chỉ hỗ trợ tải danh sách model trong app Desktop.");
  }
  return invoke<string[]>("list_provider_models", {
    provider: params.provider,
    baseUrl: params.baseUrl,
    apiKey: params.apiKey,
  });
}

type AiStreamEvent =
  | { event: "chunk"; data: string }
  | { event: "done" }
  | { event: "error"; data: string };

export async function streamAiChat(params: {
  settings: AppSettings;
  systemPrompt: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  onChunk: (text: string) => void;
  onDone: () => void;
  onError: (err: string) => void;
}): Promise<void> {
  if (!isTauri()) {
    params.onError(
      "Tính năng gọi API AI trực tiếp yêu cầu chạy trong ứng dụng Desktop Tauri."
    );
    return;
  }

  const channel = new Channel<AiStreamEvent>();
  channel.onmessage = (msg) => {
    if (msg.event === "chunk") {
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
