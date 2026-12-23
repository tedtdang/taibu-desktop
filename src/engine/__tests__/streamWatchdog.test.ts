import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStreamWatchdog } from "../streamWatchdog";

describe("createStreamWatchdog", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("fires onTimeout after 90s of inactivity and invalidates runId", () => {
    const onTimeout = vi.fn();
    const watchdog = createStreamWatchdog({ timeoutMs: 90_000, onTimeout });

    const id = watchdog.start();
    expect(watchdog.isCurrent(id)).toBe(true);

    vi.advanceTimersByTime(89_999);
    expect(onTimeout).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onTimeout).toHaveBeenCalledTimes(1);
    expect(onTimeout).toHaveBeenCalledWith(id);
    expect(watchdog.isCurrent(id)).toBe(false);
  });

  it("resets the 90s timer on each bump(id)", () => {
    const onTimeout = vi.fn();
    const watchdog = createStreamWatchdog({ timeoutMs: 90_000, onTimeout });

    const id = watchdog.start();
    vi.advanceTimersByTime(60_000);
    watchdog.bump(id);
    vi.advanceTimersByTime(60_000);
    expect(onTimeout).not.toHaveBeenCalled();

    vi.advanceTimersByTime(30_000);
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it("cancel() clears timer and ignores late callbacks", () => {
    const onTimeout = vi.fn();
    const watchdog = createStreamWatchdog({ timeoutMs: 90_000, onTimeout });

    const id = watchdog.start();
    watchdog.cancel();
    expect(watchdog.isCurrent(id)).toBe(false);

    vi.advanceTimersByTime(120_000);
    expect(onTimeout).not.toHaveBeenCalled();
  });
});
