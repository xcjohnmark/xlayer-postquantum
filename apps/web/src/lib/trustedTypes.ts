/**
 * Trusted Types (plan 8.5.4). The CSP requires them for every script sink and names the only policies that may exist:
 *
 * - `default`, which the browser applies to plain strings. Next's Turbopack runtime loads route chunks by setting
 *   `script.src` to a string, so the default policy lets through same-origin scripts under `/_next/static/` and nothing
 *   else. It has no `createHTML` or `createScript`, so every HTML and script-text sink stays blocked.
 * - `pouch-sw`, for the one URL Pouch's own code registers: the service worker.
 */
export const SW_POLICY = "pouch-sw";
export const SW_URL = "/sw.js";
export const CHUNK_PREFIX = "/_next/static/";

interface ScriptUrlPolicy {
  createScriptURL(url: string): unknown;
}
interface TrustedTypesFactory {
  createPolicy(name: string, rules: { createScriptURL(url: string): string }): ScriptUrlPolicy;
  defaultPolicy?: unknown;
}

const factory = () => (globalThis as { trustedTypes?: TrustedTypesFactory }).trustedTypes;

/** Exported for tests: whether a script URL may be loaded by Next's runtime. */
export function isChunkUrl(url: string, origin: string): boolean {
  let u: URL;
  try {
    u = new URL(url, origin);
  } catch {
    return false;
  }
  return u.origin === origin && u.pathname.startsWith(CHUNK_PREFIX) && u.pathname.endsWith(".js") && !u.search;
}

/** Runs once, when the root layout's client module loads, before any route chunk is fetched. */
export function installDefaultPolicy(): void {
  const tt = factory();
  if (!tt || tt.defaultPolicy) return;
  const origin = globalThis.location.origin;
  tt.createPolicy("default", {
    createScriptURL(url) {
      if (isChunkUrl(url, origin)) return url;
      throw new TypeError(`Blocked script URL: ${url}`);
    },
  });
}

let swPolicy: ScriptUrlPolicy | undefined;

/** The service worker URL as a TrustedScriptURL where the browser has Trusted Types, else the plain string. */
export function serviceWorkerUrl(): string {
  const tt = factory();
  if (!tt) return SW_URL;
  swPolicy ??= tt.createPolicy(SW_POLICY, {
    createScriptURL(url) {
      if (url !== SW_URL) throw new TypeError("Pouch only registers its own service worker");
      return url;
    },
  });
  return swPolicy.createScriptURL(SW_URL) as string;
}
