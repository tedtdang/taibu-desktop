import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pkgVersion = (name: string): string =>
  JSON.parse(readFileSync(require.resolve(`${name}/package.json`), "utf8")).version;
const appVersion: string = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8")
).version;

function gitCommit(): string {
  const sha = process.env.GITHUB_SHA?.trim();
  if (sha) return sha.slice(0, 7);
  try {
    return execSync("git rev-parse --short=7 HEAD", { encoding: "utf8" }).trim() || "dev";
  } catch {
    return "dev";
  }
}

const appCommit = gitCommit();

const emitVersionJson = () => ({
  name: "emit-version-json",
  generateBundle(this: { emitFile: (file: { type: "asset"; fileName: string; source: string }) => void }) {
    this.emitFile({
      type: "asset",
      fileName: "version.json",
      source: JSON.stringify({ version: appVersion, commit: appCommit }) + "\n",
    });
  },
});

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), emitVersionJson()],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_COMMIT__: JSON.stringify(appCommit),
    __IZTRO_VERSION__: JSON.stringify(pkgVersion("iztro")),
    __LUNAR_JS_VERSION__: JSON.stringify(pkgVersion("lunar-javascript")),
  },
  clearScreen: false,
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("iztro") || id.includes("lunar-javascript")) return "astro-engine";
          if (
            id.includes("react-markdown") ||
            id.includes("remark-") ||
            id.includes("unified") ||
            id.includes("mdast-") ||
            id.includes("micromark")
          ) {
            return "markdown";
          }
          if (
            id.includes("react-dom") ||
            id.includes("scheduler") ||
            /node_modules[\\/]react[\\/]/.test(id)
          ) {
            return "react-vendor";
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
});
