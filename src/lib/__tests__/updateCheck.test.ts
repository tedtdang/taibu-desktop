import { describe, expect, it, vi } from "vitest";
import { checkForDesktopUpdate, isNewerVersion } from "../updateCheck";

describe("isNewerVersion", () => {
  it("nhận diện phiên bản mới hơn theo semver", () => {
    expect(isNewerVersion("0.3.1", "0.3.0")).toBe(true);
    expect(isNewerVersion("0.4.0", "0.3.9")).toBe(true);
    expect(isNewerVersion("1.0.0", "0.9.9")).toBe(true);
    expect(isNewerVersion("v0.3.1", "0.3.0")).toBe(true);
  });

  it("trả false khi bằng nhau, cũ hơn hoặc chuỗi không hợp lệ", () => {
    expect(isNewerVersion("0.3.0", "0.3.0")).toBe(false);
    expect(isNewerVersion("0.2.9", "0.3.0")).toBe(false);
    expect(isNewerVersion("invalid", "0.3.0")).toBe(false);
  });
});

describe("checkForDesktopUpdate", () => {
  it("trả về phiên bản mới khi remote mới hơn", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ version: "0.3.1" }), { status: 200 })
    );
    expect(await checkForDesktopUpdate("0.3.0", fetcher as unknown as typeof fetch)).toBe("0.3.1");
  });

  it("trả về null khi cùng phiên bản hoặc lỗi mạng", async () => {
    const sameFetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ version: "0.3.0" }), { status: 200 })
    );
    expect(await checkForDesktopUpdate("0.3.0", sameFetcher as unknown as typeof fetch)).toBeNull();

    const failFetcher = vi.fn().mockRejectedValue(new Error("network error"));
    expect(await checkForDesktopUpdate("0.3.0", failFetcher as unknown as typeof fetch)).toBeNull();
  });
});
