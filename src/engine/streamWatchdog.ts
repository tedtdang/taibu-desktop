export interface StreamWatchdog {
  start: () => number;
  bump: (id: number) => void;
  cancel: () => void;
  isCurrent: (id: number) => boolean;
}

export function createStreamWatchdog(options: {
  timeoutMs?: number;
  onTimeout: (timedOutRunId: number) => void;
}): StreamWatchdog {
  const timeoutMs = options.timeoutMs ?? 90_000;
  let runId = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const arm = (activeId: number) => {
    clearTimer();
    timer = setTimeout(() => {
      if (runId !== activeId) return;
      runId += 1;
      timer = null;
      options.onTimeout(activeId);
    }, timeoutMs);
  };

  return {
    start() {
      runId += 1;
      arm(runId);
      return runId;
    },
    bump(id: number) {
      if (id !== runId) return;
      arm(id);
    },
    cancel() {
      runId += 1;
      clearTimer();
    },
    isCurrent(id: number) {
      return id === runId;
    },
  };
}
