/**
 * The one script URL that Pouch's own code sets: the service worker, under the policy `pouch-sw`. The CSP allows this
 * policy and `default`, which the build puts in front of Next's own runtime (scripts/shell.mjs, trustChunks).
 */
export const SW_POLICY = "pouch-sw";
export const SW_URL = "/sw.js";

interface ScriptUrlPolicy {
  createScriptURL(url: string): unknown;
}
interface TrustedTypesFactory {
  createPolicy(name: string, rules: { createScriptURL(url: string): string }): ScriptUrlPolicy;
}

const factory = () => (globalThis as { trustedTypes?: TrustedTypesFactory }).trustedTypes;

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
