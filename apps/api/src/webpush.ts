/**
 * Web Push from a Worker (technical.md §12.10; decided: a small implementation in the repository on
 * WebCrypto, because the Node `web-push` package needs Node crypto). Payloads are encrypted with RFC 8291 (aes128gcm,
 * RFC 8188, one record) and requests carry a VAPID JWT (RFC 8292, ES256, `exp` at most 24 hours ahead).
 * Tested against the RFC 8291 Appendix A values.
 */

/** WebCrypto takes only bytes with a buffer of their own. */
type Bytes = Uint8Array<ArrayBuffer>;

export interface PushSubscriptionKeys {
  endpoint: string;
  /** The user agent's P-256 public key, uncompressed (65 bytes), base64url. */
  p256dh: string;
  /** The 16-byte authentication secret, base64url. */
  auth: string;
}

export interface VapidKeys {
  /** Uncompressed P-256 public key (65 bytes), base64url: also given to the browser as `applicationServerKey`. */
  publicKey: string;
  /** The private scalar `d` (32 bytes), base64url. A Worker secret (VAPID_PRIVATE_KEY). */
  privateKey: string;
}

const enc = new TextEncoder();
const RECORD_SIZE = 4096;

export function b64uEncode(bytes: Bytes): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64uDecode(text: string): Bytes {
  const s = atob(text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function concat(...parts: Bytes[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, bytes: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8));
}

/** A P-256 private key as JWK from the scalar and the uncompressed public point. */
function jwk(privateD: Bytes, publicPoint: Bytes): JsonWebKey {
  if (publicPoint.length !== 65 || publicPoint[0] !== 4) throw new Error("expected an uncompressed P-256 point");
  return {
    kty: "EC",
    crv: "P-256",
    d: b64uEncode(privateD),
    x: b64uEncode(publicPoint.slice(1, 33)),
    y: b64uEncode(publicPoint.slice(33, 65)),
    ext: true,
  };
}

export interface EncryptOptions {
  /** Fixed values for the RFC test vector; omitted in production (a fresh key pair and salt per message). */
  salt?: Bytes;
  sender?: { privateKey: Bytes; publicKey: Bytes };
}

/** RFC 8291 §3.4: the aes128gcm body for one push message. */
export async function encryptPayload(
  plaintext: Bytes,
  sub: Pick<PushSubscriptionKeys, "p256dh" | "auth">,
  opts: EncryptOptions = {},
): Promise<Bytes> {
  const uaPublic = b64uDecode(sub.p256dh);
  const authSecret = b64uDecode(sub.auth);
  if (authSecret.length !== 16) throw new Error("auth secret must be 16 bytes");
  const salt = opts.salt ?? crypto.getRandomValues(new Uint8Array(16));

  let asPrivate: CryptoKey;
  let asPublic: Bytes;
  if (opts.sender) {
    asPrivate = await crypto.subtle.importKey(
      "jwk",
      jwk(opts.sender.privateKey, opts.sender.publicKey),
      { name: "ECDH", namedCurve: "P-256" },
      false,
      ["deriveBits"],
    );
    asPublic = opts.sender.publicKey;
  } else {
    const pair = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
      "deriveBits",
    ])) as CryptoKeyPair;
    asPrivate = pair.privateKey;
    asPublic = new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer);
  }

  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, asPrivate, 256));
  const keyInfo = concat(enc.encode("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);

  // One record: the plaintext, then the 0x02 delimiter of the last record (RFC 8188 §2).
  if (plaintext.length + 1 + 16 > RECORD_SIZE) throw new Error("push payload too large");
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonce, tagLength: 128 },
      aes,
      concat(plaintext, new Uint8Array([2])),
    ),
  );
  const header = new Uint8Array(16 + 4 + 1);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE);
  header[20] = asPublic.length;
  return concat(header, asPublic, ciphertext);
}

/** RFC 8292: `Authorization: vapid t=<jwt>, k=<public key>` for the push service at `endpoint`. */
export async function vapidAuthorization(
  endpoint: string,
  keys: VapidKeys,
  subject: string,
  nowSec: number,
): Promise<string> {
  const header = b64uEncode(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64uEncode(
    enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: nowSec + 12 * 3600, sub: subject })),
  );
  const key = await crypto.subtle.importKey(
    "jwk",
    jwk(b64uDecode(keys.privateKey), b64uDecode(keys.publicKey)),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  // WebCrypto returns the raw r || s signature (64 bytes), which is what JWS ES256 expects.
  const sig = new Uint8Array(
    await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${header}.${claims}`)),
  );
  return `vapid t=${header}.${claims}.${b64uEncode(sig)}, k=${keys.publicKey}`;
}

/**
 * Push services Pouch will post to. Anything else is refused when a subscription is saved, so the Worker can't be
 * pointed at an arbitrary URL.
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /(^|\.)push\.apple\.com$/,
  /\.notify\.windows\.com$/,
];

export function isPushEndpoint(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.port && PUSH_HOSTS.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
}

/** Sends one message. Returns the push service's status: 201 accepted; 404 or 410 means the subscription is gone. */
export async function sendPush(
  sub: PushSubscriptionKeys,
  payload: object,
  vapid: VapidKeys,
  opts: { subject: string; nowSec: number; urgency: "normal" | "high" },
): Promise<number> {
  const body = await encryptPayload(enc.encode(JSON.stringify(payload)), sub);
  const res = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      authorization: await vapidAuthorization(sub.endpoint, vapid, opts.subject, opts.nowSec),
      "content-encoding": "aes128gcm",
      "content-type": "application/octet-stream",
      ttl: "86400",
      urgency: opts.urgency,
    },
    body,
    signal: AbortSignal.timeout(10_000),
  });
  return res.status;
}
