/**
 * Webhook signatures (technical.md §13.4; plan 7.5.2). Pouch signs every delivery with
 * `Pouch-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, t + "." + rawBody)>`. Receivers verify against the raw body,
 * reject a `t` more than 300 seconds from their clock, compare in constant time and deduplicate by the body's `id`.
 * WebCrypto only, so the same code runs in the Worker, in Node 22+ and in browsers.
 */

export const WEBHOOK_SIGNATURE_HEADER = "Pouch-Signature";
export const WEBHOOK_TOLERANCE_SEC = 300;

const enc = new TextEncoder();

export async function hmacSha256Hex(key: string | Uint8Array<ArrayBuffer>, message: string): Promise<string> {
  const k = await crypto.subtle.importKey(
    "raw",
    typeof key === "string" ? enc.encode(key) : key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(message)));
  return [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time comparison of two strings of the same length (hex digests). */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The header value for a body signed at `tSec`. */
export async function signWebhook(secret: string, rawBody: string, tSec: number): Promise<string> {
  return `t=${tSec},v1=${await hmacSha256Hex(secret, `${tSec}.${rawBody}`)}`;
}

export type WebhookCheck = { ok: true } | { ok: false; reason: "MALFORMED" | "TOO_OLD" | "BAD_SIGNATURE" };

/** Reference receiver check (TC7.13). `rawBody` must be the exact bytes received, not re-serialised JSON. */
export async function verifyWebhook(
  secret: string,
  header: string | null | undefined,
  rawBody: string,
  nowSec: number,
  toleranceSec = WEBHOOK_TOLERANCE_SEC,
): Promise<WebhookCheck> {
  const parts = new Map(
    (header ?? "").split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()] as const;
    }),
  );
  const t = parts.get("t");
  const v1 = parts.get("v1");
  if (!t || !/^\d{1,12}$/.test(t) || !v1 || !/^[0-9a-f]{64}$/.test(v1)) return { ok: false, reason: "MALFORMED" };
  if (Math.abs(nowSec - Number(t)) > toleranceSec) return { ok: false, reason: "TOO_OLD" }; // r1-ok: a timestamp
  const expected = await hmacSha256Hex(secret, `${t}.${rawBody}`);
  return timingSafeEqual(expected, v1) ? { ok: true } : { ok: false, reason: "BAD_SIGNATURE" };
}
