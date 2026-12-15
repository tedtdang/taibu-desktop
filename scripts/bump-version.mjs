import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

export function isValidSemver(version) {
  return typeof version === "string" && SEMVER_RE.test(version.trim());
}

export function bumpPackageJson(raw, version) {
  const data = JSON.parse(raw);
  data.version = version;
  return JSON.stringify(data, null, 2) + "\n";
}

export function bumpTauriConf(raw, version) {
  const data = JSON.parse(raw);
  data.version = version;
  return JSON.stringify(data, null, 2) + "\n";
}

export function bumpCargoToml(raw, version) {
  const updated = raw.replace(
    /(\[package\][\s\S]*?\r?\nversion\s*=\s*)"[^"]*"/,
    `$1"${version}"`
  );
  if (updated === raw) {
    throw new Error("Không tìm thấy trường version trong [package] của Cargo.toml");
  }
  return updated;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const nextVersion = process.argv[2]?.trim();
  if (!isValidSemver(nextVersion)) {
    console.error("Cách dùng: npm run version:bump -- <X.Y.Z>");
    process.exit(1);
  }

  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const pkgPath = path.join(rootDir, "package.json");
  const tauriConfPath = path.join(rootDir, "src-tauri", "tauri.conf.json");
  const cargoPath = path.join(rootDir, "src-tauri", "Cargo.toml");

  fs.writeFileSync(pkgPath, bumpPackageJson(fs.readFileSync(pkgPath, "utf8"), nextVersion), "utf8");
  fs.writeFileSync(
    tauriConfPath,
    bumpTauriConf(fs.readFileSync(tauriConfPath, "utf8"), nextVersion),
    "utf8"
  );
  fs.writeFileSync(
    cargoPath,
    bumpCargoToml(fs.readFileSync(cargoPath, "utf8"), nextVersion),
    "utf8"
  );

  console.log(`Đã cập nhật phiên bản lên ${nextVersion}`);
}
