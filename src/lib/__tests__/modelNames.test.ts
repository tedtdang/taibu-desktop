import { afterEach, describe, expect, it, vi } from "vitest";
import { formatModelName } from "../modelNames";
import { DEFAULT_SETTINGS, streamAiChat } from "../tauriApi";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("formatModelName", () => {
  it("chuyển các model mặc định/dự phòng sang tên hiển thị thân thiện", () => {
    expect(formatModelName("gemini-3.6-flash")).toBe("Gemini 3.6 Flash");
    expect(formatModelName("google/gemma-4-31b-it:free")).toBe(
      "Gemma 4 31B (miễn phí)"
    );
    expect(formatModelName("nvidia/nemotron-3-ultra-550b-a55b:free")).toBe(
      "Nemotron 3 Ultra (miễn phí)"
    );
  });

  it("đặt tên thân thiện cho mọi bản Gemini trong chuỗi dự phòng", () => {
    expect(formatModelName("  gemini-3.8-flash  ")).toBe("Gemini 3.8 Flash");
    expect(formatModelName("gemini-3.7-flash")).toBe("Gemini 3.7 Flash");
    expect(formatModelName("gemini-3.5-flash-lite")).toBe("Gemini 3.5 Flash Lite");
    expect(formatModelName("gemini-2.5-pro")).toBe("Gemini 2.5 Pro");
  });

  it("giữ nguyên id đối với model khác", () => {
    expect(formatModelName("openrouter/free")).toBe("openrouter/free");
    expect(formatModelName("gemini-3.1-flash-image")).toBe("gemini-3.1-flash-image");
  });
});

describe("streamAiChat onModel", () => {
  it("đọc header X-Taibu-Model từ phản hồi proxy khi có", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode('data: {"choices":[{"delta":{"content":"Xin chào"}}]}\n\n')
        );
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(stream, {
          status: 200,
          headers: {
            "Content-Type": "text/event-stream",
            "X-Taibu-Model": "nvidia/nemotron-3-ultra-550b-a55b:free",
          },
        })
      )
    );

    const onModel = vi.fn();
    const onChunk = vi.fn();
    const onDone = vi.fn();
    const onError = vi.fn();

    await streamAiChat({
      settings: { ...DEFAULT_SETTINGS, model: "gemini-3.6-flash" },
      systemPrompt: "SYS",
      messages: [{ role: "user", content: "Hi" }],
      onModel,
      onChunk,
      onDone,
      onError,
    });

    expect(onModel).toHaveBeenCalledTimes(1);
    expect(onModel).toHaveBeenCalledWith("nvidia/nemotron-3-ultra-550b-a55b:free");
    expect(onChunk).toHaveBeenCalledWith("Xin chào");
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
  });

  it("dùng settings.model khi phản hồi không có header X-Taibu-Model", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(stream, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        })
      )
    );

    const onModel = vi.fn();
    await streamAiChat({
      settings: { ...DEFAULT_SETTINGS, model: "gemini-3.6-flash" },
      systemPrompt: "SYS",
      messages: [{ role: "user", content: "Hi" }],
      onModel,
      onChunk: vi.fn(),
      onDone: vi.fn(),
      onError: vi.fn(),
    });

    expect(onModel).toHaveBeenCalledTimes(1);
    expect(onModel).toHaveBeenCalledWith("gemini-3.6-flash");
  });
});
