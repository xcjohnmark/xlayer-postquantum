import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { KEY_PATTERNS, scan, secretNames } from "../../../scripts/lint/bundle-secrets.mjs";
import {
  contentSecurityPolicy,
  firstFonts,
  headersFile,
  inlineBlocks,
  KEYLESS,
  keyCodeIn,
  MAX_RULES,
  prefetchAlias,
  preloadFonts,
  servedPath,
  serviceWorker,
  sha256b64,
  TRUST_CHUNKS,
  trustChunks,
} from "../scripts/shell.mjs";
import { isAddress, isRequestId, pathParam } from "../src/lib/pathParam";
import { REWRITES, SCREENS } from "../src/routes";

const web = fileURLToPath(new URL("..", import.meta.url));
const root = fileURLToPath(new URL("../../..", import.meta.url));
const temps: string[] = [];
afterAll(() => {
  for (const t of temps) rmSync(t, { recursive: true, force: true });
});

describe("8.3.3 routes", () => {
  it("every screen has a page, and every rewrite target is a screen", () => {
    for (const s of SCREENS) {
      const file = join(web, "src/app", s.path, "page.tsx");
      expect(existsSync(file), s.path).toBe(true);
    }
    const paths = new Set<string>(SCREENS.map((s) => s.path));
    for (const r of REWRITES) expect(paths.has(r.to)).toBe(true);
  });

  it("public/_redirects matches REWRITES", () => {
    const rules = readFileSync(join(web, "public/_redirects"), "utf8")
      .split("\n")
      .filter((l) => l.trim() && !l.startsWith("#"))
      .map((l) => l.trim().split(/\s+/));
    expect(rules.map(([from, to, code]) => ({ from, to, code }))).toEqual(
      REWRITES.map((r) => ({ from: r.from, to: r.to, code: "200" })),
    );
  });

  it("TC8.7 the id after /pay/ and /stocks/ is read in the browser", () => {
    const id = `0x${"ab".repeat(32)}`;
    expect(pathParam(`/pay/${id}`, "/pay/")).toBe(id);
    expect(pathParam(`/pay/${id}/`, "/pay/")).toBe(id);
    expect(pathParam("/pay/", "/pay/")).toBeNull();
    expect(pathParam(`/pay/${id}/x`, "/pay/")).toBeNull();
    expect(pathParam("/stocks/0x94", "/pay/")).toBeNull();
    expect(isRequestId(id)).toBe(true);
    expect(isRequestId(`${id}0`)).toBe(false);
    expect(isAddress("0x943bf64d566c32a2bcd41ac92fb63c111cc9de8f")).toBe(true);
    expect(isAddress("AAPL")).toBe(false);
  });
});

describe("8.5.2 / 8.5.3 CSP and _headers", () => {
  it("hashes inline scripts and styles, and skips src, empty and JSON blocks", () => {
    const html = `<head><script src="/a.js" async></script><script>self.__next_f=1</script><script></script>
      <script type="application/json">{"a":1}</script><style>b{}</style></head><body><p>hi</p></body>`;
    const b = inlineBlocks(html);
    expect(b.scripts).toEqual(["self.__next_f=1"]);
    expect(b.styles).toEqual(["b{}"]);
    expect(b.blocked).toEqual([]);
    const csp = contentSecurityPolicy({ scripts: b.scripts, styles: b.styles, apiOrigin: "https://api.usepouch.xyz" });
    expect(csp).toContain(`script-src 'self' 'sha256-${sha256b64("self.__next_f=1")}'`);
    expect(csp).toContain(`style-src 'self' 'sha256-${sha256b64("b{}")}'`);
    expect(csp).toContain("connect-src 'self' https://api.usepouch.xyz");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("require-trusted-types-for 'script'");
    expect(csp).toContain("trusted-types default pouch-sw");
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval|\*/);
  });

  it("flags markup the CSP would block", () => {
    expect(inlineBlocks(`<div style="color:red">x</div>`).blocked).toEqual(["a style attribute"]);
    expect(inlineBlocks(`<a onclick="x()">x</a>`).blocked).toEqual(["an inline event handler"]);
    expect(inlineBlocks(`<a href="javascript:x()">x</a>`).blocked).toEqual(["a javascript: URL"]);
    // Inside a script it is data, not markup.
    expect(inlineBlocks(`<script>"<div style=\\"a\\">"</script>`).blocked).toEqual([]);
  });

  it("TC8.1 the headers file: common headers, one CSP per page, Cloudflare's limits", () => {
    const text = headersFile({ fallbackCsp: "default-src 'self'", pages: [{ path: "/welcome", csp: "a" }] });
    expect(text).toContain("Cross-Origin-Opener-Policy: same-origin-allow-popups");
    expect(text).toContain("Strict-Transport-Security: max-age=63072000; includeSubDomains; preload");
    expect(text).toContain("X-Content-Type-Options: nosniff");
    expect(text).toContain("Referrer-Policy: strict-origin-when-cross-origin");
    expect(text).toMatch(/Permissions-Policy: camera=\(self\), microphone=\(\)/);
    expect(text).toContain("/welcome\n  ! Content-Security-Policy\n  Content-Security-Policy: a\n");
    // Workers would apply a "/" rule before "/*", and the home page would get both policies.
    expect(() => headersFile({ fallbackCsp: "a", pages: [{ path: "/", csp: "a" }] })).toThrow(/home page/);
    const many = Array.from({ length: MAX_RULES }, (_, i) => ({ path: `/p${i}`, csp: "a" }));
    expect(() => headersFile({ fallbackCsp: "a", pages: many })).toThrow(/rules/);
    expect(() => headersFile({ fallbackCsp: "a", pages: [{ path: "/x", csp: "a".repeat(2_000) }] })).toThrow(/line/);
  });

  it("TC9.15 finds key code in the scripts a page loads; the build stops if /bring or the public page has any", () => {
    const files: Record<string, string> = {
      "_next/static/chunks/a.js": "ui",
      "_next/static/chunks/vault.js": 'x("PASSKEY_UNSUPPORTED")',
      "_next/static/chunks/sign.js": 'Error("RejNTTPoly: unaligned block")',
    };
    const read = (f: string) => files[f] ?? "";
    const page = (...names: string[]) => names.map((n) => `<script src="/_next/static/chunks/${n}.js" async>`).join("");
    expect(keyCodeIn(page("a"), read)).toEqual([]);
    expect(keyCodeIn(page("a", "vault"), read)).toEqual(["the key vault"]);
    // A script can also be named in the data Next writes into the page.
    expect(keyCodeIn(`${page("a")}<script>f("/_next/static/chunks/sign.js\\"")</script>`, read)).toEqual([
      "the signing library",
    ]);
    expect(KEYLESS).toContain("bring.html");
  });

  it("aliases Next's segment prefetch files to the names the client requests", () => {
    expect(prefetchAlias("activity/__next.activity/__PAGE__.txt")).toBe("activity/__next.activity.__PAGE__.txt");
    expect(prefetchAlias("holdings/cash/__next.holdings/cash/__PAGE__.txt")).toBe(
      "holdings/cash/__next.holdings.cash.__PAGE__.txt",
    );
    expect(prefetchAlias("__next.__PAGE__.txt")).toBeNull();
    expect(prefetchAlias("activity/__next._tree.txt")).toBeNull();
    expect(prefetchAlias("activity.txt")).toBeNull();
  });

  it("maps exported files to served paths", () => {
    expect(servedPath("index.html")).toBe("/");
    expect(servedPath("welcome.html")).toBe("/welcome");
    expect(servedPath("settings\\security.html")).toBe("/settings/security");
  });
});

describe("8.5.4 Trusted Types default policy", () => {
  const origin = "https://usepouch.xyz";
  const install = (code: (scope: object) => void) => {
    const made: { name: string; rules: { createScriptURL(url: string): string } }[] = [];
    const scope = {
      location: { origin },
      trustedTypes: { createPolicy: (name: string, rules: never) => made.push({ name, rules }) },
    };
    code(scope);
    return made;
  };

  it("lets through only same-origin chunks under /_next/static/", () => {
    const [policy] = install(trustChunks);
    const ok = (url: string) => {
      try {
        return policy?.rules.createScriptURL(url) === url;
      } catch {
        return false;
      }
    };
    expect(policy?.name).toBe("default");
    expect(Object.keys(policy?.rules ?? {})).toEqual(["createScriptURL"]);
    expect(ok("/_next/static/chunks/a1.js")).toBe(true);
    expect(ok("https://usepouch.xyz/_next/static/chunks/a1.js")).toBe(true);
    expect(ok("/_next/static/chunks/turbopack-worker-a1.js#params=%5B%5D")).toBe(true);
    expect(ok("https://evil.example/_next/static/chunks/a1.js")).toBe(false);
    expect(ok("/_next/static/../../sw.js")).toBe(false);
    expect(ok("/sw.js")).toBe(false);
    expect(ok("/_next/static/chunks/a1.js?x=1")).toBe(false);
    expect(ok("data:text/javascript,alert(1)")).toBe(false);
    expect(ok("//evil.example/_next/static/a.js")).toBe(false);
  });

  it("is written out as the same code, and is made once", () => {
    expect(TRUST_CHUNKS).toBe(`(${trustChunks.toString()})(globalThis);\n`);
    const again = {
      location: { origin },
      trustedTypes: { defaultPolicy: {}, createPolicy: () => expect.fail("made twice") },
    };
    trustChunks(again);
    trustChunks({});
  });
});

describe("typefaces first", () => {
  const files = [
    "_next/static/media/inter-latin-opsz-normal.28vi.woff2",
    "_next/static/media/inter-latin-ext-opsz-normal.1a.woff2",
    "_next/static/media/instrument-sans-latin-wght-normal.3dx.woff2",
    "_next/static/media/instrument-sans-latin-ext-wght-normal.9.woff2",
  ];

  it("asks for the two every screen starts with, before the styles", () => {
    const fonts = firstFonts(files);
    expect(fonts).toEqual([files[0], files[2]]);
    const html = preloadFonts('<head><meta charset="utf-8"/><link rel="stylesheet" href="/a.css"/></head>', fonts);
    expect(html.match(/rel="preload"/g)).toHaveLength(2);
    expect(html.indexOf("instrument-sans")).toBeLessThan(html.indexOf("stylesheet"));
    // Without this the browser fetches each font twice.
    expect(html.match(/as="font" type="font\/woff2" crossorigin=""/g)).toHaveLength(2);
  });
});

describe("8.5.1 service worker", () => {
  type Handler = (e: unknown) => void;
  function load() {
    const handlers: Record<string, Handler> = {};
    const store = new Map<string, Response>([
      ["https://usepouch.xyz/offline", new Response("offline page")],
      ["https://usepouch.xyz/_next/static/chunks/a.js", new Response("cached chunk")],
    ]);
    let online = true;
    const fetched: string[] = [];
    const self = {
      location: new URL("https://usepouch.xyz/sw.js"),
      addEventListener: (type: string, h: Handler) => {
        handlers[type] = h;
      },
    };
    const caches = {
      match: async (r: Request | string) => store.get(typeof r === "string" ? `https://usepouch.xyz${r}` : r.url),
    };
    const fetchFn = async (r: Request) => {
      fetched.push(r.url);
      if (!online) throw new TypeError("offline");
      return new Response(`network ${r.url}`);
    };
    const src = serviceWorker({ version: "v1", precache: ["/offline"] });
    new Function("self", "caches", "fetch", "Response", src)(self, caches, fetchFn, Response);
    const dispatch = async (url: string, init: { method?: string; mode?: string } = {}) => {
      let responded: Promise<Response> | undefined;
      const request = { url, method: init.method ?? "GET", mode: init.mode ?? "cors" };
      handlers.fetch?.({ request, respondWith: (p: Promise<Response>) => (responded = p) });
      return responded ? await (await responded).text() : "passthrough";
    };
    return { dispatch, fetched, goOffline: () => (online = false) };
  }

  it("TC8.8 offline navigations get the offline page; nothing else is answered from cache", async () => {
    const sw = load();
    expect(await sw.dispatch("https://usepouch.xyz/holdings", { mode: "navigate" })).toBe(
      "network https://usepouch.xyz/holdings",
    );
    sw.goOffline();
    expect(await sw.dispatch("https://usepouch.xyz/holdings", { mode: "navigate" })).toBe("offline page");
    expect(await sw.dispatch("https://usepouch.xyz/_next/static/chunks/a.js")).toBe("cached chunk");
    // API data with balances is never cached or answered by the worker.
    expect(await sw.dispatch("https://api.usepouch.xyz/v1/holdings/0xabc")).toBe("passthrough");
    expect(await sw.dispatch("https://usepouch.xyz/holdings.txt")).toBe("passthrough");
    expect(await sw.dispatch("https://usepouch.xyz/x", { method: "POST", mode: "navigate" })).toBe("passthrough");
  });
});

describe("8.6.2 bundle scan (R24)", () => {
  const names = secretNames("APP_ORIGIN: string;\n  // secrets\n  WEBHOOK_KEY: string;\n  RELAYER_KEY?: string;\n}");

  it("reads the names in the secrets block only", () => {
    for (const n of ["WEBHOOK_KEY", "RELAYER_KEY"]) {
      expect(names).toContain(n);
    }
    expect(names).not.toContain("APP_ORIGIN");
  });

  it("TC8.6 a planted fake key fails the scan, and the CLI exits 1", () => {
    const dir = mkdtempSync(join(tmpdir(), "pouch-scan-"));
    temps.push(dir);
    mkdirSync(join(dir, "_next"));
    writeFileSync(join(dir, "index.html"), "<p>clean</p>");
    expect(scan([dir], names)).toEqual([]);
    const fake = `https://xlayer-mainnet.g.alchemy.com/v2/${"Fk3".repeat(8)}`;
    writeFileSync(join(dir, "_next", "chunk.js"), `const u="${fake}";`);
    expect(scan([dir], names)).toEqual([expect.stringContaining("an Alchemy key in a URL")]);
    writeFileSync(join(dir, "_next", "chunk.js"), "process.env.WEBHOOK_KEY");
    expect(scan([dir], names)).toEqual([expect.stringContaining("the secret name WEBHOOK_KEY")]);
    writeFileSync(join(dir, "_next", "chunk.js"), `const u="${fake}";`);
    const cli = spawnSync(process.execPath, [join(root, "scripts/lint/bundle-secrets.mjs"), dir], { encoding: "utf8" });
    expect(cli.status).toBe(1);
    expect(cli.stderr).toContain("an Alchemy key in a URL");
  });

  it("each key pattern catches its sample", () => {
    const samples = [
      "-----BEGIN EC PRIVATE KEY-----",
      `https://eth-mainnet.g.alchemy.com/v2/${"a".repeat(20)}`,
      `https://example.xlayer-mainnet.quiknode.pro/${"b".repeat(24)}`,
      `whsec_${"0".repeat(64)}`,
      "AKIAABCDEFGHIJKLMNOP",
      `ghp_${"x".repeat(36)}`,
      `sk_live_${"y".repeat(24)}`,
      `privateKey: "0x${"1".repeat(64)}"`,
    ];
    for (const [i, p] of (KEY_PATTERNS as { re: RegExp }[]).entries()) {
      expect(p.re.test(samples[i] as string), String(p.re)).toBe(true);
    }
  });
});
