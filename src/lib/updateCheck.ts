export const WEB_VERSION_URL = "https://tedtdang.github.io/taibu-desktop/version.json";
export const RELEASES_LATEST_URL = "https://github.com/tedtdang/taibu-desktop/releases/latest";

function parseSemver(v: string): [number, number, number] | null {
  const m = v.trim().replace(/^v/i, "").match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function isNewerVersion(remote: string, current: string): boolean {
  const r = parseSemver(remote);
  const c = parseSemver(current);
  if (!r || !c) return false;
  for (let i = 0; i < 3; i++) {
    if (r[i] !== c[i]) return r[i] > c[i];
  }
  return false;
}

export async function checkForDesktopUpdate(
  currentVersion: string,
  fetcher: typeof fetch = fetch
): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetcher(WEB_VERSION_URL, {
      cache: "no-store",
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));
    if (!res.ok) return null;
    const data = (await res.json()) as { version?: unknown };
    if (typeof data.version !== "string") return null;
    return isNewerVersion(data.version, currentVersion)
      ? data.version.trim().replace(/^v/i, "")
      : null;
  } catch {
    return null;
  }
}
