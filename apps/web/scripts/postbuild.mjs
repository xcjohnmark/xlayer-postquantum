// After `next build` (static export to out/): writes out/_headers and out/sw.js. See scripts/shell.mjs.
import { createHash } from "node:crypto";
import { copyFileSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  contentSecurityPolicy,
  firstFonts,
  headersFile,
  inlineBlocks,
  KEYLESS,
  keyCodeIn,
  OFFLINE_PATH,
  prefetchAlias,
  preloadFonts,
  servedPath,
  serviceWorker,
  TRUST_CHUNKS,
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

// The files that load other scripts first say which ones may load (trustChunks).
const runtime = files.filter((f) => /^_next\/static\/chunks\/turbopack-[^/]+\.js$/.test(f));
const loaders = files.filter(
  (f) => f.endsWith(".js") && readFileSync(join(out, f), "utf8").includes("TURBOPACK_NEXT_CHUNK_URLS"),
);
if (!runtime.length || loaders.some((f) => !runtime.includes(f))) {
  throw new Error(`Turbopack's runtime isn't where it was expected: ${loaders.join(", ")}`);
}
// Under new names: browsers keep these files for a year, and one from before this step would never say so.
const mark = createHash("sha256").update(TRUST_CHUNKS).digest("hex").slice(0, 8);
const renamed = runtime.map((f) => [
  f.slice(f.lastIndexOf("/") + 1, -3),
  `${f.slice(f.lastIndexOf("/") + 1, -3)}-${mark}`,
]);
for (const f of files.filter((x) => /\.(html|js|txt)$/.test(x))) {
  const was = readFileSync(join(out, f), "utf8");
  const now = renamed.reduce((text, [a, b]) => text.replaceAll(`${a}.js`, `${b}.js`), was);
  if (runtime.includes(f)) {
    rmSync(join(out, f));
    writeFileSync(join(out, f.replace(/\.js$/, `-${mark}.js`)), TRUST_CHUNKS + now);
  } else if (now !== was) writeFileSync(join(out, f), now);
}
files = [...walk(out)].map((p) => relative(out, p).replace(/\\/g, "/")).sort();

const htmlFiles = files.filter((f) => f.endsWith(".html"));

const fonts = firstFonts(files);
if (fonts.length !== 2) throw new Error(`Expected two typefaces to load first, found: ${fonts.join(", ")}`);
for (const f of htmlFiles) {
  const was = readFileSync(join(out, f), "utf8");
  const now = preloadFonts(was, fonts);
  if (now === was) throw new Error(`${f} has no stylesheet to put the typefaces before`);
  writeFileSync(join(out, f), now);
}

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
const read = (f) => readFileSync(join(out, f), "utf8");
for (const f of [...KEYLESS, ...htmlFiles.filter((x) => /^docs[\\/.]/.test(x))]) {
  for (const k of keyCodeIn(read(f), read)) problems.push(`${f} loads ${k}`);
}
// Proof that the check still finds it where it must be.
if (keyCodeIn(read("send.html"), read).length !== 2) problems.push("send.html: the check for key code finds nothing");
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
