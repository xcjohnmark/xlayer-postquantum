// The JSON in the developer guide (technical.md §13.5) has the fields the server really sends, and its error table the
// codes and statuses the server really answers with.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type Address,
  accountAddress,
  accountCode,
  CASH,
  FACTORY_ADDRESS,
  IMPLEMENTATION_ADDRESS,
  keyHash,
  PQ_VERIFIERS,
  signBusiness,
  signerFromSeed,
  singleUsePaymentId,
  toWire,
} from "@app/shared";
import { type Hex, sha256, toHex } from "viem";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { parse } from "../../web/src/lib/markdown";
import { settleCheckouts } from "../src/business";
import type { Database, Env } from "../src/env";
import type { Row } from "../src/indexer";
import { deliver } from "../src/webhooks";
import { emptyTables, localDatabase } from "./db";
import { serve } from "./server";

const pages = ["api", "webhooks"].map((f) =>
  parse(readFileSync(join(import.meta.dirname, `../../web/content/developers/${f}.md`), "utf8")),
);
const blocks = pages.flatMap((p) => p.blocks);
const json = new Map(
  blocks.flatMap((b) => (b.kind === "code" && b.lang === "json" ? [[b.title, b.text] as const] : [])),
);
const shown = (title: string) => {
  const text = json.get(title);
  if (!text) throw new Error(`The guide has no "${title}"`);
  json.delete(title);
  return JSON.parse(text);
};
/** Field names and kinds of value, all the way down. */
const shape = (x: unknown): unknown =>
  Array.isArray(x)
    ? x.slice(0, 1).map(shape)
    : x && typeof x === "object"
      ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, shape(y)]))
      : typeof x;

const key = signerFromSeed(new Uint8Array(32).fill(7));
const recoveryHash: Hex = `0x${"0a".repeat(32)}`;
const account = accountAddress(
  FACTORY_ADDRESS,
  IMPLEMENTATION_ADDRESS,
  keyHash(key.publicKey),
  recoveryHash,
).toLowerCase() as Address;
const TOKEN = toHex(1, { size: 32 });
const TX: Hex = `0x${"77".repeat(32)}`;
const HOOK = "https://api.example.com/pouch";

let db: Database;
let close: () => Promise<void>;
let env: Env;
const sent: string[] = [];
beforeAll(async () => {
  ({ db, close } = await localDatabase());
  env = { DB: db, APP_ORIGIN: "https://usepouch.xyz", RPC_URL: "https://rpc.example", WEBHOOK_SECRET: "root" } as Env;
  await emptyTables(db);
  await db
    .prepare("INSERT INTO session VALUES (?1, ?2, ?3)")
    .bind(sha256(TOKEN), account, Date.now() + 1e9)
    .run();
});
afterAll(() => close());
afterEach(() => vi.unstubAllGlobals());

async function ask(path: string, body: unknown, headers: Record<string, string>, setup = env) {
  const text = typeof body === "string" ? body : toWire(body);
  const init = body === undefined ? { headers } : { method: "POST", headers, body: text };
  const r = await serve(new Request(`https://api.usepouch.xyz/v1/${path}`, init), setup);
  // biome-ignore lint/suspicious/noExplicitAny: each step knows what it asked for
  return { status: r.status, body: (await r.json()) as any };
}

it("shows the server's own answers, messages and errors", async () => {
  vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
    if (url === HOOK) {
      sent.push(init.body);
      return new Response("ok");
    }
    const answer = ({ id, method, params }: { id: number; method: string; params: { to: string }[] }) => ({
      jsonrpc: "2.0",
      id,
      result:
        method === "eth_call" && params[0]?.to === PQ_VERIFIERS.mlDsa65
          ? toHex(1, { size: 32 })
          : method === "eth_getCode"
            ? "0x"
            : accountCode(IMPLEMENTATION_ADDRESS),
    });
    const b = JSON.parse(init.body);
    return Response.json(Array.isArray(b) ? b.map(answer) : answer(b));
  });
  const owner = { cookie: `__Host-pouch=${TOKEN}` };
  const business = { account, name: "Kicks", website: "example.com", issuedAt: 1_799_000_000n };
  const profile = { business, recoveryHash, publicKey: toHex(key.publicKey), signature: signBusiness(key, business) };
  expect((await ask("business", profile, owner)).status).toBe(200);
  const made = (await ask("business/key", {}, owner)).body.key as string;
  await ask("business/webhook", { url: HOOK }, owner);
  const server = { authorization: `Bearer ${made}` };

  const expiry = BigInt(Math.floor(Date.now() / 1_000)) + 900n;
  const terms = { usdMicros: 140_000_000n, order: "8812", expiry };
  const created = (await ask("checkouts", terms, server)).body;
  expect(shape(shown("The answer"))).toEqual(shape(created));

  const id = created.id as Hex;
  const row = {
    kind: "paid",
    address: `0x${"ab".repeat(20)}`,
    token: CASH.usdc,
    other: account,
    amount: 140_000_000n,
    paymentId: singleUsePaymentId(id),
    nonce: 0n,
    txHash: TX,
  } as unknown as Row;
  expect(await settleCheckouts(env, [row])).toBe(1);
  await deliver(env);
  const message = JSON.parse(sent[0] ?? "null");
  const example = shown("payment.settled");
  expect(shape(example)).toEqual(shape(message));
  const field = (o: object) => Object.keys(o);
  const named = pages[1]?.blocks.flatMap((b) => (b.kind === "table" && b.head[0] === "Field" ? b.rows : []));
  const fields = [...field(example).filter((k) => k !== "type" && k !== "data"), ...field(example.data)];
  expect(named?.map((r) => r[0])).toEqual(fields.map((k) => `\`${k}\``));

  expect(shape(shown("A paid checkout"))).toEqual(shape((await ask(`checkouts/${id}`, undefined, {})).body));
  expect(shape(shown("Your checkouts"))).toEqual(shape((await ask("checkouts", undefined, server)).body));

  const full = { ...env, SELLERS: { limit: async () => ({ success: false }) } } as unknown as Env;
  const broken = { ...env, DB: null } as unknown as Env;
  const refusals = [
    await ask("checkouts", { ...terms, expiry: 1n }, server),
    await ask("checkouts", terms, { authorization: "Bearer pouch_live_wrong" }),
    await ask(`checkouts/${TX}`, undefined, {}),
    await ask("checkouts", "x".repeat(20_001), server),
    await ask("checkouts", terms, server, full),
    await ask("checkouts", terms, server, broken),
  ];
  expect(shown("An error")).toEqual(refusals[0]?.body);
  const table = pages[0]?.blocks.flatMap((b) => (b.kind === "table" && b.head[1] === "HTTP" ? b.rows : []));
  expect(table?.map(([code, http]) => [code, http])).toEqual(
    refusals.map((r) => [`\`${r.body.error.code}\``, String(r.status)]),
  );
  expect([...json.keys()]).toEqual([]);
});
