// Pure helpers for the static export's post-build step (plan 8.5): the per-page CSP with the hashes of Next's inline
// scripts (decision 8.5.3), the `_headers` file for Cloudflare (8.5.2) and the shell-only service worker (8.5.1).
import { createHash } from "node:crypto";

export const sha256b64 = (text) => createHash("sha256").update(text, "utf8").digest("base64");

/** Inline `<script>` and `<style>` bodies, plus markup the CSP would block and Pouch never emits on purpose. */
export function inlineBlocks(html) {
  const scripts = [];
  const styles = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    // A script with src is covered by 'self'; an empty inline script never runs (HTML "prepare the script element").
    if (/\ssrc\s*=/i.test(m[1]) || m[2] === "") continue;
    // Data blocks (JSON) are never executed, so they need no hash.
    const type = /\stype\s*=\s*["']?([^"'\s>]+)/i.exec(m[1])?.[1]?.toLowerCase();
    if (type && !["text/javascript", "module", "application/javascript"].includes(type)) continue;
    scripts.push(m[2]);
  }
  for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) styles.push(m[1]);
  const markup = html.replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/<style\b[\s\S]*?<\/style>/gi, "");
  const blocked = [];
  if (/<[a-z][^>]*\sstyle\s*=/i.test(markup)) blocked.push("a style attribute");
  if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(markup)) blocked.push("an inline event handler");
  if (/javascript:/i.test(markup)) blocked.push("a javascript: URL");
  return { scripts, styles, blocked };
}

export const PERMISSIONS_POLICY = [
  "camera=(self)", // QR scanning (technical.md §16.2); everything else off
  "microphone=()",
  "geolocation=()",
  "payment=()",
  "usb=()",
  "serial=()",
  "hid=()",
  "bluetooth=()",
  "midi=()",
  "display-capture=()",
  "accelerometer=()",
  "gyroscope=()",
  "magnetometer=()",
  "browsing-topics=()",
].join(", ");

/**
 * technical.md §16.2. Any extra origins join connect-src and frame-src with the
 * wallet layer (Stage 9), checked against what those SDKs actually load.
 */
/** @param {{ scripts?: string[], styles?: string[], apiOrigin: string, rpcOrigin?: string }} input */
export function contentSecurityPolicy({ scripts = [], styles = [], apiOrigin, rpcOrigin }) {
  const hashes = (bodies) => [...new Set(bodies.map((b) => `'sha256-${sha256b64(b)}'`))].join(" ");
  const src = (name, base, bodies) => [name, base, hashes(bodies)].filter(Boolean).join(" ");
  return [
    "default-src 'self'",
    src("script-src", "'self'", scripts),
    src("style-src", "'self'", styles),
    "img-src 'self' data:",
    "font-src 'self'",
    ["connect-src 'self'", apiOrigin, rpcOrigin].filter(Boolean).join(" "),
    "frame-src 'none'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "require-trusted-types-for 'script'",
    "trusted-types default pouch-sw", // trustChunks below, and src/lib/trustedTypes.ts
  ].join("; ");
}

export const COMMON_HEADERS = {
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": PERMISSIONS_POLICY,
  "X-Frame-Options": "DENY",
};

// Cloudflare's limits: 100 rules, 2,000 characters a line.
export const MAX_RULES = 100;
export const MAX_LINE = 2_000;

/**
 * The `_headers` file. `/*` carries the common headers and the CSP of the home and 404 pages; every other page detaches
 * that CSP (`!`) and sets its own, because two CSP values on one response would both be enforced. Cloudflare Workers
 * applies rules sorted by path, so a `/` rule would run before `/*` and could not detach its CSP.
 * @param {{ fallbackCsp: string, pages: { path: string, csp: string }[] }} input
 */
export function headersFile({ fallbackCsp, pages }) {
  if (pages.some((p) => p.path === "/")) throw new Error("The home page must use the fallback CSP");
  const lines = ["/*", ...Object.entries(COMMON_HEADERS).map(([k, v]) => `  ${k}: ${v}`)];
  lines.push(`  Content-Security-Policy: ${fallbackCsp}`, "");
  for (const p of pages) {
    lines.push(p.path, "  ! Content-Security-Policy", `  Content-Security-Policy: ${p.csp}`, "");
  }
  lines.push("/_next/static/*", "  Cache-Control: public, max-age=31536000, immutable", "");
  lines.push("/sw.js", "  Cache-Control: no-cache", "");
  const text = lines.join("\n");
  const rules = lines.filter((l) => l.startsWith("/")).length;
  if (rules > MAX_RULES) throw new Error(`_headers has ${rules} rules; Cloudflare allows ${MAX_RULES}`);
  const long = lines.find((l) => l.length > MAX_LINE);
  if (long) throw new Error(`_headers line over ${MAX_LINE} characters: ${long.slice(0, 80)}…`);
  return text;
}

export const OFFLINE_PATH = "/offline";

/**
 * The service worker (plan 8.5.1): precaches the shell and serves the offline page when a navigation fails. It never
 * touches another origin, so API data with balances is never cached, and it never answers a non-GET request.
 */
export function serviceWorker({ version, precache }) {
  return `// Generated by apps/web/scripts/postbuild.mjs. Caches only the app shell (plan 8.5.1), never API data.
const CACHE = ${JSON.stringify(`pouch-shell-${version}`)};
const PRECACHE = ${JSON.stringify(precache)};
const OFFLINE = ${JSON.stringify(OFFLINE_PATH)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE).then((hit) => hit || Response.error())));
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
  }
});

// Notices (apps/api/src/notices.ts). A lock screen is public, so they never say how much or with whom.
const OUT = ["Money moved", "Something was paid or traded from your account. Not you? Open Pouch.", "/activity"];
const NOTICES = {
  received: ["You received money", "Open Pouch to see it.", "/activity"],
  paid: OUT, sent: OUT, sold: OUT, swapped: OUT, bought: OUT,
  "recovery-started": ["Someone is recovering your account", "Not you? Stop it now. You have 3 days.", "/settings/security"],
  "recovery-stopped": ["The recovery was stopped", "Your account keeps the key it had.", "/settings/security"],
  "keys-changed": ["Your account's keys changed", "Not you? Open Pouch now.", "/settings/security"],
};

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data.json();
  } catch {}
  const known = Object.hasOwn(NOTICES, data.kind) ? NOTICES[data.kind] : null;
  const [title, body, url] = known || ["Something happened in your account", "Open Pouch to see it.", "/activity"];
  // The tag keeps a notice that arrives twice from showing twice.
  const options = { body, tag: String(data.id), icon: "/icons/icon-192.png", data: { url }, requireInteraction: url !== "/activity" };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data.url));
});
`;
}

/**
 * Next 16's client prefetches a route segment as `x/__next.x.y.__PAGE__.txt`, while the static export writes it as
 * `x/__next.x/y/__PAGE__.txt`. Returns the name the client asks for (forward slashes), or null for other files.
 */
export function prefetchAlias(rel) {
  const p = rel.replace(/\\/g, "/");
  const i = p.indexOf("__next.");
  if (i < 0) return null;
  const rest = p.slice(i + "__next.".length);
  if (!rest.includes("/")) return null;
  return `${p.slice(0, i)}__next.${rest.replace(/\//g, ".")}`;
}

/** A page's served path from its file under out/: index.html → /, a/b.html → /a/b. */
export function servedPath(relHtml) {
  const p = relHtml.replace(/\\/g, "/").replace(/\.html$/, "");
  if (p === "index") return "/";
  return `/${p.replace(/\/index$/, "")}`;
}

/**
 * Words that only the key vault and the signing library have, and that survive being made smaller. `/bring` talks to
 * another wallet, so no code that can open or use this account's key may load there (technical.md §10.12, TC9.15). The
 * public page has no use for it either.
 */
const KEY_CODE = { "the key vault": "PASSKEY_UNSUPPORTED", "the signing library": "RejNTTPoly" };
export const KEYLESS = [
  "bring.html",
  "index.html",
  "developers.html",
  ...["quickstart", "webhooks", "api", "security"].map((p) => `developers/${p}.html`),
];

/** What a page loads of it, from its own HTML. `read` gives the text of a file under `out/`. */
export function keyCodeIn(html, read) {
  const scripts = new Set([...html.matchAll(/\/(_next\/static\/[^"'\\?\s]+\.js)/g)].map((m) => m[1]));
  const all = [...scripts].map(read).join("\n");
  return Object.keys(KEY_CODE).filter((k) => all.includes(KEY_CODE[k]));
}

/**
 * Trusted Types (plan 8.5.4). Next's Turbopack runtime loads the other scripts by setting `script.src` to a plain
 * string, and a worker's by `importScripts`. This default policy lets through this site's own scripts under
 * `/_next/static/` and nothing else. It has no `createHTML` or `createScript`, so every HTML and script-text sink stays
 * blocked.
 *
 * postbuild.mjs writes it at the top of the runtime's own files. Scripts arrive in any order, so anywhere else it could
 * run after the first load, which the CSP would block, and the page would never start.
 */
export function trustChunks(scope) {
  const tt = scope.trustedTypes;
  if (!tt || tt.defaultPolicy) return;
  const { origin } = scope.location;
  tt.createPolicy("default", {
    createScriptURL(url) {
      let u;
      try {
        u = new URL(url, origin);
      } catch {}
      if (u?.origin === origin && u.pathname.startsWith("/_next/static/") && u.pathname.endsWith(".js") && !u.search) {
        return url;
      }
      throw new TypeError(`Blocked script URL: ${url}`);
    },
  });
}
export const TRUST_CHUNKS = `(${trustChunks})(globalThis);\n`;

/**
 * The two typefaces every screen starts with, asked for with the page itself. Otherwise the browser learns of them only
 * once the styles are in and some text is laid out, and the headline is drawn twice.
 */
export const firstFonts = (files) =>
  files.filter((f) => /\/(instrument-sans-latin-wght|inter-latin-opsz)-normal\.[^/]+\.woff2$/.test(f));

export function preloadFonts(html, fonts) {
  const links = fonts
    .map((f) => `<link rel="preload" href="/${f}" as="font" type="font/woff2" crossorigin="">`)
    .join("");
  return html.replace('<link rel="stylesheet"', `${links}<link rel="stylesheet"`);
}
