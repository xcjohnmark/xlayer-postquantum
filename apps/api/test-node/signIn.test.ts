import {
  type Address,
  accountAddress,
  accountCode,
  FACTORY_ADDRESS,
  hashSignIn,
  IMPLEMENTATION_ADDRESS,
  keyHash,
  PQ_VERIFIERS,
  signDigest,
  signerFromSeed,
  toWire,
  verifyDigest,
} from "@app/shared";
import { type Hex, toHex } from "viem";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Database, Env } from "../src/env";
import worker from "../src/index";
import { emptyTables, localDatabase } from "./db";

let db: Database;
let close: () => Promise<void>;
let env: Env;
beforeAll(async () => {
  ({ db, close } = await localDatabase());
  env = { DB: db, APP_ORIGIN: "https://app.example", RPC_URL: "https://rpc.example" } as unknown as Env;
});
afterAll(() => close());

const key = signerFromSeed(new Uint8Array(32).fill(7));
const thief = signerFromSeed(new Uint8Array(32).fill(8));
const recoveryHash: Hex = `0x${"0a".repeat(32)}`;
const account = accountAddress(
  FACTORY_ADDRESS,
  IMPLEMENTATION_ADDRESS,
  keyHash(key.publicKey),
  recoveryHash,
).toLowerCase() as Address;

/** What X Layer says about the account. The verifier's answer is worked out for real, from what it is sent. */
let code: Hex;
let signerHash: Hex;
beforeEach(async () => {
  await emptyTables(db);
  code = "0x";
  signerHash = keyHash(key.publicKey);
  const answer = ({ id, method, params }: { id: number; method: string; params: { to: string; data: Hex }[] }) => {
    const [call] = params;
    let result: Hex = code;
    if (method === "eth_call" && call?.to === PQ_VERIFIERS.mlDsa65) result = toHex(verified ? 1 : 0, { size: 32 });
    else if (method === "eth_call") result = signerHash;
    return { jsonrpc: "2.0", id, result };
  };
  vi.stubGlobal("fetch", async (_: unknown, init: { body: string }) => {
    const b = JSON.parse(init.body);
    return Response.json(Array.isArray(b) ? b.map(answer) : answer(b));
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
let verified = false;

const post = (path: string, body: unknown = {}, cookie = "") =>
  worker.fetch(
    new Request(`https://api.example${path}`, { method: "POST", headers: { cookie }, body: toWire(body) }),
    env,
  );
const nonce = async () => ((await (await post("/v1/sign-in/nonce")).json()) as { nonce: Hex }).nonce;
const now = () => BigInt(Math.floor(Date.now() / 1_000));

async function attempt(o: { by?: typeof key; as?: Address; nonce?: Hex; issuedAt?: bigint; signed?: Address } = {}) {
  const by = o.by ?? key;
  const m = { account: o.as ?? account, nonce: o.nonce ?? (await nonce()), issuedAt: o.issuedAt ?? now() };
  const signature = signDigest(by, hashSignIn({ ...m, account: o.signed ?? m.account }));
  const publicKey = toHex(by.publicKey);
  verified = verifyDigest(publicKey, hashSignIn(m), signature);
  return post("/v1/sign-in", { ...m, recoveryHash, publicKey, signature });
}
const cookieOf = (r: Response) => (r.headers.get("set-cookie") ?? "").split(";")[0] as string;
const mine = (cookie: string) =>
  worker.fetch(new Request("https://api.example/v1/activity", { headers: { cookie } }), env);

it("signs in with the account's own key, before the account exists, and reads its history", async () => {
  const r = await attempt();
  expect(r.status).toBe(200);
  expect(r.headers.get("set-cookie")).toMatch(
    /^__Host-pouch=0x[0-9a-f]{64}; Path=\/; .*HttpOnly; Secure; SameSite=Strict$/,
  );
  expect(await r.json()).toEqual({ account });
  const h = await mine(cookieOf(r));
  expect(h.status).toBe(200);
  expect(await h.json()).toMatchObject({ items: [] });
});

it("never keeps the token itself", async () => {
  const token = cookieOf(await attempt()).split("=")[1];
  const { results } = await db.prepare("SELECT token_hash FROM session").all<{ token_hash: string }>();
  expect(results).toHaveLength(1);
  expect(results[0]?.token_hash).not.toBe(token);
});

it("TC4.6 refuses a code used twice, a made-up one, and one older than five minutes", async () => {
  const once = await nonce();
  expect((await attempt({ nonce: once })).status).toBe(200);
  expect((await attempt({ nonce: once })).status).toBe(401);
  expect((await attempt({ nonce: `0x${"99".repeat(32)}` })).status).toBe(401);
  const late = await nonce();
  vi.useFakeTimers({ now: Date.now() + 301_000, toFake: ["Date"] });
  expect((await attempt({ nonce: late })).status).toBe(401);
});

it("refuses someone else's key, a signature for another account, and an old message", async () => {
  expect((await attempt({ by: thief })).status).toBe(401);
  expect((await attempt({ signed: `0x${"12".repeat(20)}` })).status).toBe(401);
  expect((await attempt({ issuedAt: now() - 400n })).status).toBe(401);
});

it("once the account exists, only the key it holds now works, so a replaced key is locked out", async () => {
  code = accountCode(IMPLEMENTATION_ADDRESS);
  expect((await attempt()).status).toBe(200);
  signerHash = keyHash(thief.publicKey);
  expect((await attempt()).status).toBe(401);
  code = "0x6001";
  signerHash = keyHash(key.publicKey);
  expect((await attempt()).status).toBe(401);
});

it("a session ends on sign-out, everywhere when asked, and by itself after a week unused", async () => {
  const [a, b] = [cookieOf(await attempt()), cookieOf(await attempt())];
  expect((await post("/v1/sign-out", {}, a)).headers.get("set-cookie")).toContain("Max-Age=0");
  expect((await mine(a)).status).toBe(401);
  expect((await mine(b)).status).toBe(200);
  const c = cookieOf(await attempt());
  await post("/v1/sign-out/everywhere", {}, c);
  expect((await mine(b)).status).toBe(401);
  const d = cookieOf(await attempt());
  const start = Date.now();
  vi.useFakeTimers({ now: start + 6 * 86_400_000, toFake: ["Date"] });
  expect((await mine(d)).status).toBe(200);
  vi.setSystemTime(start + 12 * 86_400_000);
  expect((await mine(d)).status).toBe(200);
  vi.setSystemTime(start + 20 * 86_400_000);
  expect((await mine(d)).status).toBe(401);
});

it("nobody reads a history without a session", async () => {
  expect((await mine("")).status).toBe(401);
  expect((await mine(`__Host-pouch=0x${"00".repeat(32)}`)).status).toBe(401);
});
