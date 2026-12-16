import type { BirthInput, Profile } from "../types/chart";
import { MAX_BIRTH_YEAR, MIN_BIRTH_YEAR } from "./birthLimits";
import { migrateProfile } from "./profileMigration";

export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 2 * 1024 * 1024;
export const MAX_NAME_LENGTH = 100;
export const MAX_NOTE_LENGTH = 500;
export const MAX_META_LENGTH = 100;
export const MAX_PROFILES_PER_BACKUP = 500;
export { MAX_BIRTH_YEAR, MIN_BIRTH_YEAR };

export interface ProfileBackup {
  version: number;
  exportedAt: string;
  profiles: Profile[];
}

export type DuplicateStrategy = "skip" | "overwrite" | "keep-both";

function sanitizeProfile(p: Profile): Profile {
  const clean: Profile = {
    id: p.id,
    name: p.name.trim(),
    birth: {
      year: p.birth.year,
      month: p.birth.month,
      day: p.birth.day,
      hour: p.birth.hour,
      minute: p.birth.minute,
      gender: p.birth.gender,
      isLunar: p.birth.isLunar,
      isLeapMonth: p.birth.isLeapMonth,
    },
    createdAt: p.createdAt,
  };
  if (p.gmt) clean.gmt = p.gmt;
  if (p.note) clean.note = p.note;
  return clean;
}

export function exportProfilesToJson(
  profiles: Profile[],
  now: Date = new Date()
): string {
  const payload: ProfileBackup = {
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    profiles: profiles.map(sanitizeProfile),
  };
  return JSON.stringify(payload, null, 2);
}

function daysInSolarMonth(year: number, month: number): number {
  if (month === 2) {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return isLeap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function isValidBirth(b: unknown): b is BirthInput {
  if (!b || typeof b !== "object") return false;
  const o = b as Record<string, unknown>;
  if (
    !Number.isInteger(o.year) ||
    !Number.isInteger(o.month) ||
    !Number.isInteger(o.day) ||
    !Number.isInteger(o.hour) ||
    !Number.isInteger(o.minute) ||
    (o.gender !== "male" && o.gender !== "female") ||
    typeof o.isLunar !== "boolean" ||
    typeof o.isLeapMonth !== "boolean"
  ) {
    return false;
  }
  const year = o.year as number;
  const month = o.month as number;
  const day = o.day as number;
  const hour = o.hour as number;
  const minute = o.minute as number;

  if (year < MIN_BIRTH_YEAR || year > MAX_BIRTH_YEAR) return false;
  if (month < 1 || month > 12) return false;
  if (hour < 0 || hour > 23) return false;
  if (minute < 0 || minute > 59) return false;
  if (!o.isLunar && o.isLeapMonth) return false;
  if (day < 1) return false;
  return o.isLunar ? day <= 30 : day <= daysInSolarMonth(year, month);
}

const GMT_FORMAT_RE = /^GMT([+-])(\d{1,2})$/;

function isValidGmt(gmt: string): boolean {
  const m = gmt.match(GMT_FORMAT_RE);
  if (!m) return false;
  const n = Number(m[2]);
  if (!Number.isInteger(n)) return false;
  return m[1] === "-" ? n >= 1 && n <= 12 : n >= 0 && n <= 14;
}

function isValidIsoDate(value: string): boolean {
  return !Number.isNaN(Date.parse(value));
}

function isValidProfile(p: unknown): p is Profile {
  if (!p || typeof p !== "object") return false;
  const o = p as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id.trim() || o.id.length > MAX_META_LENGTH) return false;
  if (typeof o.name !== "string" || !o.name.trim() || o.name.trim().length > MAX_NAME_LENGTH) return false;
  if (
    typeof o.createdAt !== "string" ||
    !o.createdAt.trim() ||
    o.createdAt.length > MAX_META_LENGTH ||
    !isValidIsoDate(o.createdAt)
  ) {
    return false;
  }
  if (
    o.gmt !== undefined &&
    (typeof o.gmt !== "string" || o.gmt.length > MAX_META_LENGTH || !isValidGmt(o.gmt))
  ) {
    return false;
  }
  if (o.note !== undefined && (typeof o.note !== "string" || o.note.length > MAX_NOTE_LENGTH)) return false;
  return isValidBirth(o.birth);
}

export function parseProfileBackup(
  raw: string
): { ok: true; data: ProfileBackup } | { ok: false; error: string } {
  if (raw.length > MAX_BACKUP_BYTES) {
    return { ok: false, error: "File sao lưu vượt quá giới hạn 2 MB." };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "File sao lưu không phải JSON hợp lệ." };
  }

  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "Cấu trúc file sao lưu không hợp lệ." };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.version !== BACKUP_VERSION) {
    return {
      ok: false,
      error: `Phiên bản sao lưu không được hỗ trợ (nhận: ${String(obj.version ?? "trống")}, cần: ${BACKUP_VERSION}).`,
    };
  }
  if (
    typeof obj.exportedAt !== "string" ||
    !obj.exportedAt.trim() ||
    obj.exportedAt.length > MAX_META_LENGTH ||
    !isValidIsoDate(obj.exportedAt)
  ) {
    return { ok: false, error: "File sao lưu thiếu trường exportedAt hợp lệ." };
  }
  if (!Array.isArray(obj.profiles)) {
    return { ok: false, error: "File sao lưu thiếu danh sách profiles." };
  }
  if (obj.profiles.length > MAX_PROFILES_PER_BACKUP) {
    return {
      ok: false,
      error: `File sao lưu vượt quá giới hạn ${MAX_PROFILES_PER_BACKUP} hồ sơ.`,
    };
  }

  const profiles: Profile[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < obj.profiles.length; i++) {
    const item = obj.profiles[i];
    if (!isValidProfile(item)) {
      return {
        ok: false,
        error: `Hồ sơ thứ ${i + 1} trong file bị thiếu trường hoặc sai kiểu dữ liệu.`,
      };
    }
    if (seenIds.has(item.id)) {
      return {
        ok: false,
        error: `Phát hiện id hồ sơ bị trùng trong file: "${item.id}".`,
      };
    }
    seenIds.add(item.id);
    try {
      profiles.push(migrateProfile(sanitizeProfile(item)));
    } catch {
      return {
        ok: false,
        error: `Hồ sơ thứ ${i + 1} gặp lỗi khi chuẩn hóa dữ liệu.`,
      };
    }
  }

  return {
    ok: true,
    data: {
      version: BACKUP_VERSION,
      exportedAt: obj.exportedAt,
      profiles,
    },
  };
}

function sameBirth(a: BirthInput, b: BirthInput): boolean {
  return (
    a.year === b.year &&
    a.month === b.month &&
    a.day === b.day &&
    a.hour === b.hour &&
    a.minute === b.minute &&
    a.gender === b.gender &&
    a.isLunar === b.isLunar &&
    a.isLeapMonth === b.isLeapMonth
  );
}

export function findDuplicateIndices(
  existing: Profile[],
  imported: Profile[]
): Set<number> {
  const dupes = new Set<number>();
  imported.forEach((imp, idx) => {
    const match = existing.some(
      (ex) =>
        ex.id === imp.id ||
        (ex.name.trim().toLowerCase() === imp.name.trim().toLowerCase() &&
          sameBirth(ex.birth, imp.birth))
    );
    if (match) dupes.add(idx);
  });
  return dupes;
}

export function mergeImportedProfiles(
  existing: Profile[],
  imported: Profile[],
  strategy: DuplicateStrategy
): { merged: Profile[]; added: number; updated: number; skipped: number } {
  const result = [...existing];
  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const imp of imported) {
    const matchIdx = result.findIndex(
      (ex) =>
        ex.id === imp.id ||
        (ex.name.trim().toLowerCase() === imp.name.trim().toLowerCase() &&
          sameBirth(ex.birth, imp.birth))
    );

    if (matchIdx === -1) {
      result.push(imp);
      added++;
      continue;
    }

    if (strategy === "skip") {
      skipped++;
    } else if (strategy === "overwrite") {
      result[matchIdx] = { ...imp, id: result[matchIdx].id };
      updated++;
    } else {
      const suffix = " (bản sao)";
      const base = imp.name.slice(0, MAX_NAME_LENGTH - suffix.length);
      result.push({
        ...imp,
        id: crypto.randomUUID(),
        name: `${base}${suffix}`,
      });
      added++;
    }
  }

  return { merged: result, added, updated, skipped };
}
