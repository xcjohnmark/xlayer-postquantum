// Bundles the SDK into two files with nothing to install beside it, writes its types, and packs it where the website
// serves it: https://usepouch.xyz/sdk/pouch-sdk.tgz, which `npm install` accepts.
import { execSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const cwd = fileURLToPath(new URL(".", import.meta.url));
const out = fileURLToPath(new URL("../../apps/web/public/sdk/", import.meta.url));
rmSync(`${cwd}dist`, { recursive: true, force: true });
await build({
  absWorkingDir: cwd,
  entryPoints: ["src/index.ts", "src/react.ts"],
  outdir: "dist",
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  minifySyntax: true,
  external: ["react"],
  logLevel: "warning",
});
execSync("npx tsc -p .", { cwd, stdio: "inherit" });
const [packed] = JSON.parse(execSync("npm pack --json", { cwd, encoding: "utf8" }));
mkdirSync(out, { recursive: true });
copyFileSync(`${cwd}${packed.filename}`, `${out}pouch-sdk.tgz`);
rmSync(`${cwd}${packed.filename}`);
console.log(`sdk: ${packed.files.length} files, ${packed.size} bytes packed`);
