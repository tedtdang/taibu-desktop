import type { Profile } from "../types/chart";

const GMT_TOKEN_RE = /\bGMT([+-])(\d{1,2})\b/g;

function isValidGmtOffset(sign: string, rawNum: string): boolean {
  const n = Number(rawNum);
  if (!Number.isInteger(n)) return false;
  return sign === "-" ? n >= 0 && n <= 12 : n >= 0 && n <= 14;
}

/**
 * Di trú hồ sơ cũ: tách mã GMT hợp lệ (GMT-12..GMT+14) từ `profile.note`
 * sang `profile.gmt` nếu `profile.gmt` chưa có.
 * Không đoán khi `note` chứa nhiều mã GMT khác nhau.
 */
export function migrateProfile(profile: Profile): Profile {
  if (profile.gmt) return profile;
  const note = profile.note;
  if (!note) return profile;

  const validTokens = new Set<string>();
  for (const match of note.matchAll(GMT_TOKEN_RE)) {
    const [full, sign, num] = match;
    if (isValidGmtOffset(sign, num)) {
      validTokens.add(full);
    }
  }

  if (validTokens.size !== 1) return profile;

  const [gmt] = Array.from(validTokens);
  const cleanedNote = note
    .replace(GMT_TOKEN_RE, (full, sign, num) =>
      isValidGmtOffset(sign, num) ? " " : full
    )
    .replace(/^[\s·\-|,;/]+|[\s·\-|,;/]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (!cleanedNote) {
    const { note: _removed, ...rest } = profile;
    return { ...rest, gmt };
  }

  return { ...profile, gmt, note: cleanedNote };
}
