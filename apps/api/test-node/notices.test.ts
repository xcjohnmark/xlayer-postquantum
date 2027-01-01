import type { Address } from "@app/shared";
import { sha256, toHex } from "viem";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Database, Env } from "../src/env";
import worker from "../src/index";
import type { Run } from "../src/indexer";
import { sendNotices } from "../src/notices";
import { b64uDecode, b64uEncode, encryptPayload, isPushEndpoint, vapidAuthorization } from "../src/webpush";
import { emptyTables, localDatabase } from "./db";

// RFC 8291, Appendix A.
const RFC = {
  plaintext: "V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24",
  asPrivate: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
  asPublic: "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  auth: "BTBZMqHH6r4Tts7J_aSIgg",
  salt: "DGv6ra1nlYgDCS1FRnbzlw",
  header:
    "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  ciphertext: "8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ",
};
const ADA = `0x${"a1".repeat(20)}` as Address;
const BO = `0x${"b2".repeat(20)}` as Address;
const phone = (n: number | string) => `https://fcm.googleapis.com/fcm/send/${n}`;
const word = (n: number) => toHex(n, { size: 32 });

let db: Database;
let close: () => Promise<void>;
let env: Env;
let pair: CryptoKeyPair;
beforeAll(async () => {
  ({ db, close } = await localDatabase());
  pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  env = {
    DB: db,
    APP_ORIGIN: "https://app.example",
    VAPID_PUBLIC_KEY: b64uEncode(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey))),
    VAPID_PRIVATE_KEY: (await crypto.subtle.exportKey("jwk", pair.privateKey)).d,
  } as unknown as Env;
});
afterAll(() => close());

let pushed: { url: string; urgency: string }[];
let answer: number;
beforeEach(async () => {
  await emptyTables(db);
  pushed = [];
  answer = 201;
  vi.stubGlobal("fetch", async (url: string, init: { headers: Record<string, string> }) => {
    pushed.push({ url, urgency: init.headers.urgency as string });
    if (!answer) throw new Error("offline");
    return new Response(null, { status: answer });
  });
});
afterEach(() => vi.unstubAllGlobals());

const token = (a: Address) => word(a === ADA ? 1 : 2);
async function post(path: string, body: unknown, as?: Address) {
  if (as) {
    await db
      .prepare("INSERT OR REPLACE INTO session VALUES (?1, ?2, ?3)")
      .bind(sha256(token(as)), as, Date.now() + 1e9)
      .run();
  }
  const headers = { cookie: as ? `__Host-pouch=${token(as)}` : "" };
  const r = await worker.fetch(
    new Request(`https://api.example${path}`, { method: "POST", headers, body: JSON.stringify(body) }),
    env,
  );
  return r.status;
}
const on = (account: Address, n: number | string, over = {}) =>
  post(
    "/v1/push",
    { account, endpoint: phone(n), p256dh: RFC.p256dh, auth: RFC.auth, incoming: true, outgoing: true, ...over },
    account,
  );
let row = 0;
const happened = (address: Address, kind: string, block = 100, time = Date.now() + 1_000) =>
  db
    .prepare(
      `INSERT INTO activity (id, address, kind, detail, block_number, block_hash, block_time_ms, tx_hash, log_index)
       VALUES (?1, ?2, ?3, '{}', ?4, ?5, ?6, ?5, 0)`,
    )
    .bind(`t${row++}`, address, kind, block, word(1), time)
    .run();
const RUN: Run = { from: 90n, to: 110n, final: 50n, reorg: false, rows: [] };
const devices = async () =>
  (await db.prepare("SELECT endpoint FROM push_subscription ORDER BY endpoint").all<{ endpoint: string }>()).results;

it("encrypts the standard's own example exactly", async () => {
  const body = await encryptPayload(b64uDecode(RFC.plaintext), RFC, {
    salt: b64uDecode(RFC.salt),
    sender: { privateKey: b64uDecode(RFC.asPrivate), publicKey: b64uDecode(RFC.asPublic) },
  });
  expect(b64uEncode(body.slice(0, 86))).toBe(RFC.header);
  expect(b64uEncode(body.slice(86))).toBe(RFC.ciphertext);
});

it("signs each message for the push service it goes to", async () => {
  const keys = { publicKey: env.VAPID_PUBLIC_KEY as string, privateKey: env.VAPID_PRIVATE_KEY as string };
  const header = await vapidAuthorization(phone(1), keys, "https://app.example", 1_800_000_000);
  const [, h, c, s] = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=/.exec(header) as RegExpExecArray;
  const claims = JSON.parse(new TextDecoder().decode(b64uDecode(c as string)));
  expect(claims).toEqual({ aud: "https://fcm.googleapis.com", exp: 1_800_043_200, sub: "https://app.example" });
  const signature = b64uDecode(s as string);
  const how = { name: "ECDSA", hash: "SHA-256" };
  expect(await crypto.subtle.verify(how, pair.publicKey, signature, new TextEncoder().encode(`${h}.${c}`))).toBe(true);
});

it("posts only to real push services", () => {
  expect(isPushEndpoint(phone(1))).toBe(true);
  expect(isPushEndpoint("https://web.push.apple.com/x")).toBe(true);
  for (const bad of [
    "http://fcm.googleapis.com/x",
    "https://evil.example/x",
    "https://fcm.googleapis.com.evil.example/",
    "x",
  ]) {
    expect(isPushEndpoint(bad)).toBe(false);
  }
});

it("TC7.8 tells every device of the account that a recovery started, once", async () => {
  await on(ADA, 1, { incoming: false, outgoing: false });
  await on(ADA, 2);
  await on(BO, 3);
  await happened(ADA, "received", 95);
  await happened(ADA, "recovery-started", 99);
  expect(await sendNotices(env, RUN)).toBe(3);
  expect(pushed.map((p) => p.url).sort()).toEqual([phone(1), phone(2), phone(2)]);
  expect(pushed.map((p) => p.urgency).sort()).toEqual(["high", "high", "normal"]);
  expect(await sendNotices(env, RUN)).toBe(0);
});

it("sends a recovery notice in the first run, however much else is waiting", async () => {
  await on(ADA, 1);
  for (let i = 0; i < 35; i++) await happened(ADA, "received", 91);
  await happened(ADA, "recovery-started", 109);
  expect(await sendNotices(env, RUN)).toBe(20);
  expect(pushed.filter((p) => p.urgency === "high")).toHaveLength(1);
  expect(await sendNotices(env, RUN)).toBe(16);
});

it("respects both switches", async () => {
  await on(ADA, 1, { incoming: false });
  await on(BO, 2, { outgoing: false });
  for (const a of [ADA, BO]) for (const k of ["received", "paid", "rewrapped"]) await happened(a, k);
  await sendNotices(env, RUN);
  expect(pushed).toHaveLength(2);
});

it("says nothing about what happened before notices were turned on", async () => {
  await on(ADA, 1);
  await happened(ADA, "received", 100, Date.now() - 60_000);
  expect(await sendNotices(env, RUN)).toBe(0);
});

it("tries again after a failure, and forgets a device that is gone", async () => {
  await on(ADA, 1);
  await happened(ADA, "received");
  for (answer of [0, 500, 429]) expect(await sendNotices(env, RUN)).toBe(0);
  answer = 201;
  expect(await sendNotices(env, { ...RUN, from: 111n, to: 120n })).toBe(1);
  await happened(ADA, "received");
  answer = 410;
  await sendNotices(env, RUN);
  expect(await devices()).toEqual([]);
});

it("needs a session of that same account, and a device follows the account it is given to", async () => {
  expect(
    await post("/v1/push", {
      account: ADA,
      endpoint: phone(1),
      p256dh: RFC.p256dh,
      auth: RFC.auth,
      incoming: true,
      outgoing: true,
    }),
  ).toBe(401);
  expect(await on(ADA, 1, { account: BO })).toBe(401);
  expect(await on(ADA, 1, { endpoint: "https://evil.example/x" })).toBe(400);
  expect(await on(ADA, 1)).toBe(200);
  expect(await on(BO, 1)).toBe(200);
  await happened(ADA, "received");
  expect(await sendNotices(env, RUN)).toBe(0);
  expect(await post("/v1/push/off", { endpoint: phone(1) })).toBe(200);
  expect(await devices()).toEqual([]);
});

it("keeps ten devices at most for one account", async () => {
  for (let i = 0; i < 12; i++) await on(ADA, `d${i}`);
  expect(await devices()).toHaveLength(10);
});

it("offers nothing until the server has its key", async () => {
  const ask = async (e: Env) => (await worker.fetch(new Request("https://api.example/v1/push"), e)).json();
  expect(await ask(env)).toEqual({ publicKey: env.VAPID_PUBLIC_KEY });
  expect(await ask({ ...env, VAPID_PRIVATE_KEY: "" })).toEqual({ publicKey: null });
});
