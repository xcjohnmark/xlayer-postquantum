// `npm run build -w @app/web`: the static export, then out/_headers and out/sw.js (scripts/postbuild.mjs).
// Next's telemetry is switched off for every build (no data to third parties, R25).
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("..", import.meta.url));
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1" };
const run = (args) => {
  const r = spawnSync(process.execPath, args, { cwd, env, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
run([fileURLToPath(import.meta.resolve("next/dist/bin/next")), "build"]);
run(["scripts/postbuild.mjs"]);
