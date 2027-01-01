import {
  type Address,
  accountAddress,
  accountCode,
  CASH,
  checkoutIsGenuine,
  FACTORY_ADDRESS,
  IMPLEMENTATION_ADDRESS,
  keyHash,
  PQ_VERIFIERS,
  quantumAccountAbi,
  StoredCheckoutSchema,
  signBusiness,
  signerFromSeed,
  singleUsePaymentId,
  toWire,
  verifyWebhook,
} from "@app/shared";
import * as v from "valibot";
import { encodeAbiParameters, encodeEventTopics, type Hex, sha256, toHex } from "viem";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { settleCheckouts } from "../src/business";
import type { Database, Env } from "../src/env";
import worker from "../src/index";
import type { Row } from "../src/indexer";
import { deliver } from "../src/webhooks";
import { emptyTables, localDatabase } from "./db";

let db: Database;
let close: () => Promise<void>;
let env: Env;
beforeAll(async () => {
  ({ db, close } = await localDatabase());
  env = {
    DB: db,
    APP_ORIGIN: "https://app.example",
    RPC_URL: "https://rpc.example",
    WEBHOOK_SECRET: "test-root",
  } as unknown as Env;
});
afterAll(() => close());

const key = signerFromSeed(new Uint8Array(32).fill(7));
const recoveryHash: Hex = `0x${"0a".repeat(32)}`;
const signerHash = keyHash(key.publicKey);
const account = accountAddress(
  FACTORY_ADDRESS,
  IMPLEMENTATION_ADDRESS,
  signerHash,
  recoveryHash,
).toLowerCase() as Address;
const PAYER = `0x${"ab".repeat(20)}` as Address;
const TX: Hex = `0x${"77".repeat(32)}`;
const HOOK = "https://api.kicks.example/pouch";
const TOKEN = toHex(1, { size: 32 });

let verified: boolean;
let logs: unknown[];
let payerCode: Hex;
let hookStatus: number;
let sent: { url: string; body: string; signature: string }[];
beforeEach(async () => {
  await emptyTables(db);
  await db
    .prepare("INSERT INTO session VALUES (?1, ?2, ?3)")
    .bind(sha256(TOKEN), account, Date.now() + 1e9)
    .run();
  [verified, logs, payerCode, hookStatus, sent] = [true, [], accountCode(IMPLEMENTATION_ADDRESS), 200, []];
  const answer = ({ id, method, params }: { id: number; method: string; params: { to: string }[] }) => {
    let result: unknown = "0x";
    if (method === "eth_getCode")
      result = (params[0] as unknown as string).toLowerCase() === account ? "0x" : payerCode;
    if (method === "eth_call" && params[0]?.to === PQ_VERIFIERS.mlDsa65) result = toHex(verified ? 1 : 0, { size: 32 });
    if (method === "eth_getTransactionReceipt")
      result = { transactionHash: TX, blockNumber: "0x1", status: "0x1", logs };
    return { jsonrpc: "2.0", id, result };
  };
  vi.stubGlobal("fetch", async (url: string, init: { body: string; headers: Record<string, string> }) => {
    if (url === HOOK) {
      sent.push({ url, body: init.body, signature: init.headers["Pouch-Signature"] as string });
      if (!hookStatus) throw new Error("down");
      return new Response(null, { status: hookStatus });
    }
    const b = JSON.parse(init.body);
    return Response.json(Array.isArray(b) ? b.map(answer) : answer(b));
  });
});
afterEach(() => vi.unstubAllGlobals());

const owner = { cookie: `__Host-pouch=${TOKEN}` };
async function ask(path: string, body?: unknown, headers: Record<string, string> = owner) {
  const init = body === undefined ? { headers } : { method: "POST", headers, body: toWire(body) };
  const r = await worker.fetch(new Request(`https://api.example/v1/${path}`, init), env);
  // biome-ignore lint/suspicious/noExplicitAny: each test knows what it asked for
  return { status: r.status, body: (await r.json()) as any };
}
const profile = (over = {}) => {
  const business = { account, name: "Kicks", website: "kicks.example", issuedAt: 1_800_000_000n, ...over };
  return { business, recoveryHash, publicKey: toHex(key.publicKey), signature: signBusiness(key, business) };
};
const soon = () => BigInt(Math.floor(Date.now() / 1_000)) + 900n;
const order = (over = {}) => ({
  usdMicros: 140_000_000n,
  order: "8812",
  expiry: soon(),
  salt: `0x${"05".repeat(32)}`,
  ...over,
});
async function open(over = {}) {
  expect((await ask("business", profile())).status).toBe(200);
  return (await ask("checkouts", order(over))).body as { id: Hex; url: string };
}
const paidLog = (id: Hex, amount = 140_000_000n, to: Address = account) => ({
  address: PAYER,
  topics: encodeEventTopics({
    abi: quantumAccountAbi,
    eventName: "Paid",
    args: { paymentId: singleUsePaymentId(id), token: CASH.usdc, to },
  }),
  data: encodeAbiParameters(
    [{ type: "uint256" }, { type: "address" }, { type: "uint256" }, { type: "uint256" }],
    [amount, CASH.usdc, 700_000n, 0n],
  ),
  transactionHash: TX,
  logIndex: "0x0",
  blockNumber: "0x1",
  blockHash: TX,
  transactionIndex: "0x0",
  removed: false,
});

it("a business signs once, and its checkouts prove themselves to the payer's device", async () => {
  const { id, url } = await open({ returnUrl: "https://www.kicks.example/thanks" });
  expect(url).toBe(`https://app.example/checkout/${id}`);
  const { body } = await ask(`checkouts/${id}`, undefined, {});
  const stored = v.parse(StoredCheckoutSchema, body);
  expect(checkoutIsGenuine(id, stored, null)).toBe(true);
  const altered = [
    { ...stored, checkout: { ...stored.checkout, usdMicros: 1n } },
    { ...stored, checkout: { ...stored.checkout, order: "8813" } },
    { ...stored, seller: { ...stored.seller, business: { ...stored.seller.business, account: PAYER } } },
    { ...stored, seller: { ...stored.seller, business: { ...stored.seller.business, name: "Kicks!" } } },
    { ...stored, seller: { ...stored.seller, signature: `0x${"00".repeat(3309)}` as Hex } },
  ];
  for (const bad of altered) expect(checkoutIsGenuine(id, bad, null)).toBe(false);
  // Once its key is replaced, a profile signed with the old key counts for nothing.
  expect(checkoutIsGenuine(id, stored, `0x${"99".repeat(32)}`)).toBe(false);
});

it("only the account itself can set up its business", async () => {
  expect((await ask("business", profile(), {})).status).toBe(401);
  verified = false;
  expect((await ask("business", profile())).body.error.code).toBe("SIGNATURE_INVALID");
  verified = true;
  expect((await ask("business", { ...profile(), recoveryHash: TX })).status).toBe(400);
  expect((await ask("business", profile({ account: PAYER }))).status).toBe(401);
  expect((await ask("business", profile({ name: "Kicks\u202e" }))).status).toBe(400);
  expect((await ask("checkouts", order())).body.error.code).toBe("NO_BUSINESS");
});

it("an API key makes checkouts and nothing else, and a new one ends the old one", async () => {
  await ask("business", profile());
  const first = (await ask("business/key", {})).body.key as string;
  const as = (k: string) => ({ authorization: `Bearer ${k}` });
  expect((await ask("checkouts", order(), as(first))).status).toBe(200);
  expect((await ask("checkouts", undefined, as(first))).body.checkouts).toHaveLength(1);
  for (const path of ["business/key", "business/webhook", "business/webhook/test"]) {
    expect((await ask(path, { url: HOOK }, as(first))).status).toBe(401);
  }
  const second = (await ask("business/key", {})).body.key as string;
  expect((await ask("checkouts", order(), as(first))).status).toBe(401);
  expect((await ask("checkouts", order(), as(second))).status).toBe(200);
  expect(JSON.stringify(await db.prepare("SELECT * FROM business").all())).not.toContain(second);
  expect((await ask("business")).body.keyEnd).toBe(second.slice(-4));
});

it("refuses a checkout that is too big, too long, or sends the customer somewhere else", async () => {
  await ask("business", profile());
  const now = soon() - 900n;
  for (const bad of [
    { usdMicros: 250_000_001n },
    { usdMicros: 0n },
    { order: "" },
    { expiry: now + 90_000n },
    { expiry: now - 5n },
    { returnUrl: "https://evil.example/" },
    { returnUrl: "https://notkicks.example/" },
    { returnUrl: "http://kicks.example/" },
    { returnUrl: "javascript:alert(1)" },
  ]) {
    expect(
      (await ask("checkouts", order(bad))).status,
      JSON.stringify(bad, (_, x) => String(x)),
    ).toBe(400);
  }
  // The same terms sent twice are one checkout.
  const same = order();
  expect((await ask("checkouts", same)).body.id).toBe((await ask("checkouts", same)).body.id);
  expect((await ask("checkouts")).body.checkouts).toHaveLength(1);
});

it("TC15.3 is paid only by X Layer's own record, and then tells the business once", async () => {
  const { id } = await open();
  const { secret } = (await ask("business/webhook", { url: HOOK })).body;
  const report = () => ask(`checkouts/${id}/paid`, { txHash: TX }, {});
  for (const wrong of [[], [paidLog(id, 1n)], [paidLog(TX)], [paidLog(id, 140_000_000n, PAYER)]]) {
    logs = wrong;
    expect((await report()).body.error.code).toBe("NOT_PAID");
  }
  logs = [paidLog(id)];
  payerCode = "0x6001";
  expect((await report()).body.error.code).toBe("NOT_PAID");
  expect(sent).toHaveLength(0);
  payerCode = accountCode(IMPLEMENTATION_ADDRESS);
  expect((await report()).body.payment).toMatchObject({ txHash: TX, payer: PAYER });
  expect((await report()).status).toBe(200);
  expect(sent).toHaveLength(1);
  const [message] = sent;
  if (!message) throw new Error("no message");
  const now = Math.floor(Date.now() / 1_000);
  expect(await verifyWebhook(secret, message.signature, message.body, now)).toEqual({ ok: true });
  expect(await verifyWebhook(secret, message.signature, message.body.replace("8812", "8813"), now)).toMatchObject({
    ok: false,
  });
  expect(JSON.parse(message.body)).toMatchObject({
    type: "payment.settled",
    data: { checkoutId: id, order: "8812", usdMicros: "140000000", txHash: TX, recipient: account },
  });
});

it("the indexer settles it when the payer's app closed, and refuses a cent paid with its ID", async () => {
  const { id } = await open();
  await ask("business/webhook", { url: HOOK });
  const row = (amount: bigint) =>
    ({
      kind: "paid",
      address: PAYER,
      token: CASH.usdc,
      other: account,
      amount,
      paymentId: singleUsePaymentId(id),
      nonce: 0n,
      txHash: TX,
    }) as unknown as Row;
  expect(await settleCheckouts(env, [row(10_000n)])).toBe(0);
  expect(await settleCheckouts(env, [row(140_000_000n)])).toBe(1);
  expect(await settleCheckouts(env, [row(140_000_000n)])).toBe(0);
  expect(await deliver(env)).toBe(1);
  expect((await ask("checkouts")).body.checkouts[0].txHash).toBe(TX);
});

it("keeps trying a server that is down, with the same message, and stops after a day", async () => {
  const { id } = await open();
  await ask("business/webhook", { url: HOOK });
  logs = [paidLog(id)];
  hookStatus = 0;
  await ask(`checkouts/${id}/paid`, { txHash: TX }, {});
  const start = Date.now();
  expect(await deliver(env, start)).toBe(0);
  expect(sent).toHaveLength(1);
  hookStatus = 500;
  const HALF_HOUR = 1_800_000;
  for (let i = 1; i <= 60; i++) await deliver(env, start + i * HALF_HOUR);
  expect(sent.length).toBeGreaterThan(8);
  expect(new Set(sent.map((s) => s.body)).size).toBe(1);
  const before = sent.length;
  hookStatus = 200;
  await deliver(env, start + 200 * HALF_HOUR);
  expect(sent).toHaveLength(before);
});

it("sends only to public https addresses, and a test shows the answer", async () => {
  await ask("business", profile());
  for (const url of [
    "http://a.example",
    "https://localhost/x",
    "https://127.0.0.1/",
    "https://[::1]/",
    "https://a.example:8443/",
    "https://u:p@a.example/",
  ]) {
    expect((await ask("business/webhook", { url })).status, url).toBe(400);
  }
  expect((await ask("business/webhook/test", {})).status).toBe(404);
  await ask("business/webhook", { url: HOOK });
  hookStatus = 503;
  expect((await ask("business/webhook/test", {})).body).toEqual({ status: 503 });
  expect((await ask("business/webhook", { url: "" })).body).toEqual({ secret: null });
});
