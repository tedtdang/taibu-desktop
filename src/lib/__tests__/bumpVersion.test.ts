// @ts-nocheck
import { describe, expect, it } from "vitest";
import {
  bumpCargoToml,
  bumpPackageJson,
  bumpTauriConf,
  isValidSemver,
} from "../../../scripts/bump-version.mjs";

describe("bump-version", () => {
  it("kiểm tra định dạng semver hợp lệ", () => {
    expect(isValidSemver("0.2.0")).toBe(true);
    expect(isValidSemver("1.0.0-beta.1")).toBe(true);
    expect(isValidSemver("v0.2.0")).toBe(false);
    expect(isValidSemver("0.2")).toBe(false);
  });

  it("cập nhật version trong package.json và tauri.conf.json", () => {
    const pkg = JSON.stringify({ name: "taibu-desktop", version: "0.1.0" }, null, 2);
    expect(JSON.parse(bumpPackageJson(pkg, "0.2.0")).version).toBe("0.2.0");

    const conf = JSON.stringify({ productName: "Taibu", version: "0.1.0" }, null, 2);
    expect(JSON.parse(bumpTauriConf(conf, "0.2.0")).version).toBe("0.2.0");
  });

  it("cập nhật đúng version trong [package] của Cargo.toml", () => {
    const toml = `[package]\nname = "taibu-desktop"\nversion = "0.1.0"\n\n[dependencies]\ntauri = { version = "2" }\n`;
    const out = bumpCargoToml(toml, "0.2.0");
    expect(out).toContain('version = "0.2.0"');
    expect(out).toContain('tauri = { version = "2" }');
  });
});
