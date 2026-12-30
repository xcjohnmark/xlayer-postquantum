// After `next build` (static export to out/): writes out/_headers and out/sw.js. See scripts/shell.mjs.
import { createHash } from "node:crypto";
import { copyFileSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  contentSecurityPolicy,
  headersFile,
  inlineBlocks,
  OFFLINE_PATH,
  prefetchAlias,
  servedPath,
  serviceWorker,
} from "./shell.mjs";

const out = fileURLToPath(new URL("../out", import.meta.url));
const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL ?? "https://api.usepouch.xyz").origin;
// The wallet reads balances from X Layer directly (src/lib/chain.ts).
const rpcOrigin = new URL(process.env.NEXT_PUBLIC_RPC_URL ?? "https://rpc.xlayer.tech").origin;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

let files = [...walk(out)].map((p) => relative(out, p).replace(/\\/g, "/")).sort();
// Segment prefetch files under the names the client requests (see prefetchAlias).
for (const f of files) {
  const alias = prefetchAlias(f);
  if (alias) copyFileSync(join(out, f), join(out, alias));
}
files = [...walk(out)].map((p) => relative(out, p).replace(/\\/g, "/")).sort();
const htmlFiles = files.filter((f) => f.endsWith(".html"));

// The id pages behind the `_redirects` rewrites answer for the shareable paths too (src/routes.ts REWRITES).
const rewrites = readFileSync(join(out, "_redirects"), "utf8")
  .split("\n")
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith("#"))
  .map((l) => l.split(/\s+/))
  .map(([from, to]) => ({ from: from.replace(/:[a-z]+$/i, "*"), to }));

const pages = [];
// The home page and the 404 page share the `/*` rule's CSP (see headersFile).
const shared = { scripts: [], styles: [], files: 0 };
const problems = [];
for (const f of htmlFiles) {
  const { scripts, styles, blocked } = inlineBlocks(readFileSync(join(out, f), "utf8"));
  for (const b of blocked) problems.push(`${f}: ${b} (the CSP would block it)`);
  const path = servedPath(f);
  if (path === "/_not-found") continue;
  if (path === "/" || path === "/404") {
    shared.scripts.push(...scripts);
    shared.styles.push(...styles);
    shared.files++;
    continue;
  }
  const csp = contentSecurityPolicy({ scripts, styles, apiOrigin, rpcOrigin });
  pages.push({ path, csp });
  for (const r of rewrites.filter((x) => x.to === path)) pages.push({ path: r.from, csp });
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
if (shared.files !== 2) throw new Error("out/index.html or out/404.html is missing");
const fallbackCsp = contentSecurityPolicy({ ...shared, apiOrigin, rpcOrigin });
writeFileSync(join(out, "_headers"), headersFile({ fallbackCsp, pages }));

// The shell: scripts, styles, and the Latin subsets of the fonts (other subsets load when a page needs them).
const shellFile = (f) =>
  f.startsWith("_next/static/") && !f.endsWith(".map") && (!f.endsWith(".woff2") || /-latin-[a-z]+-normal\./.test(f));
const precache = ["/boot.js", OFFLINE_PATH, "/manifest.webmanifest", ...files.filter(shellFile).map((f) => `/${f}`)];
const version = createHash("sha256")
  .update(precache.join("\n"))
  .update(readFileSync(join(out, "offline.html")))
  .digest("hex")
  .slice(0, 16);
writeFileSync(join(out, "sw.js"), serviceWorker({ version, precache }));

const bytes = precache
  .filter((p) => p.startsWith("/_next/"))
  .reduce((n, p) => n + statSync(join(out, p.slice(1))).size, 0);
console.log(
  `postbuild: ${pages.length} CSP rules, ${precache.length} shell files (${(bytes / 1024).toFixed(0)} KiB), sw ${version}`, // r1-ok: a log line
);
