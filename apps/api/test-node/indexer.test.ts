import {
  type Address,
  AMOUNT,
  ANY_DOLLAR,
  CASH,
  FACTORY_ADDRESS,
  noteHash,
  type PaymentRequest,
  quantumAccountAbi,
  quantumAccountFactoryAbi,
  requestId,
  requestPaymentId,
  STOCKS,
  signerFromSeed,
  signRequest,
  toWire,
} from "@app/shared";
import { encodeAbiParameters, encodeEventTopics, erc20Abi, type Hex, toHex } from "viem";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import type { BatchedReader } from "../src/chain";
import type { Database, Env } from "../src/env";
import { history, payments } from "../src/history";
import { cleanUp, indexOnce, readCursor, settleRequests, watch } from "../src/indexer";
import { RequestBox } from "../src/requests";
import { emptyTables, localDatabase } from "./db";
import { memory } from "./memory";

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await localDatabase());
});
afterAll(() => close());

const ADA = `0x${"a1".repeat(20)}` as Address;
const SHOP = `0x${"5b".repeat(20)}` as Address;
const OTHER = `0x${"cc".repeat(20)}` as Address;
const apple = STOCKS[0] as (typeof STOCKS)[number];
const word = (n: number | bigint) => toHex(n, { size: 32 });
const HUGE = 123_456_789_012_345_678_901_234_567_890n;

/** X Layer as its public node shows it, with blocks that can be replaced. */
class Chain {
  head = 2_000n;
  safe = 1_950n;
  final = 1_000n;
  fork = 0n;
  forkedAt = 0n;
  logs: { address: Address; topics: Hex[]; data: Hex; blockNumber: bigint; transactionHash: Hex; logIndex: number }[] =
    [];
  widest = 0n;
  searches = 0;
  private n = 0;

  hash = (b: bigint) => word(b + (b >= this.forkedAt ? this.fork * 1_000_000n : 0n));
  private add(address: Address, topics: unknown, data: Hex, block: bigint, tx = word(0xf000 + this.n)) {
    this.logs.push({
      address,
      topics: topics as Hex[],
      data,
      blockNumber: block,
      transactionHash: tx,
      logIndex: this.n++,
    });
    return tx;
  }
  create(account: Address, block: bigint) {
    const topics = encodeEventTopics({ abi: quantumAccountFactoryAbi, eventName: "AccountCreated", args: { account } });
    return this.add(
      FACTORY_ADDRESS,
      topics,
      encodeAbiParameters([{ type: "bytes32" }, { type: "bytes32" }], [word(1), word(2)]),
      block,
    );
  }
  pay(
    from: Address,
    to: Address,
    amount: bigint,
    block: bigint,
    o: { id?: Hex; tx?: Hex; token?: Address; nonce?: bigint } = {},
  ) {
    const topics = encodeEventTopics({
      abi: quantumAccountAbi,
      eventName: "Paid",
      args: { paymentId: o.id ?? word(7), token: o.token ?? CASH.usdc, to },
    });
    const types = [{ type: "uint256" }, { type: "uint256" }, { type: "address" }, { type: "uint256" }] as const;
    return this.add(
      from,
      topics,
      encodeAbiParameters(types, [amount, amount / 200n, OTHER, o.nonce ?? 0n]),
      block,
      o.tx,
    );
  }
  move(token: Address, from: Address, to: Address, value: bigint, block: bigint, tx?: Hex) {
    const topics = encodeEventTopics({ abi: erc20Abi, eventName: "Transfer", args: { from, to } });
    return this.add(token, topics, encodeAbiParameters([{ type: "uint256" }], [value]), block, tx);
  }
  reader(): BatchedReader {
    const block = (number: bigint) => ({ number, hash: this.hash(number), timestamp: 1_700_000_000n + number });
    return {
      getBlock: async (a: { blockTag?: string; blockNumber?: bigint } = {}) =>
        block(
          a.blockNumber ?? (a.blockTag === "safe" ? this.safe : a.blockTag === "finalized" ? this.final : this.head),
        ),
      getLogs: async (a: {
        fromBlock: bigint;
        toBlock: bigint;
        event?: unknown;
        address?: Address[];
        args?: { to: Address[] };
      }) => {
        this.searches++;
        if (a.toBlock - a.fromBlock + 1n > this.widest) this.widest = a.toBlock - a.fromBlock + 1n;
        const found = this.logs.filter((l) => l.blockNumber >= a.fromBlock && l.blockNumber <= a.toBlock);
        return found
          .filter((l) => {
            const to = l.topics[2] && (`0x${l.topics[2].slice(26)}` as Address);
            const isMove = l.topics[0] === encodeEventTopics({ abi: erc20Abi, eventName: "Transfer" })[0];
            return a.event ? isMove && a.address?.includes(l.address) && to && a.args?.to.includes(to) : !isMove;
          })
          .map((l) => ({
            ...l,
            blockHash: this.hash(l.blockNumber),
            blockTimestamp: 1_700_000_000n + l.blockNumber,
            ...(l.address === FACTORY_ADDRESS
              ? { eventName: "AccountCreated", args: { account: `0x${(l.topics[1] as Hex).slice(26)}` } }
              : { args: a.event ? { to: `0x${(l.topics[2] as Hex).slice(26)}` } : {} }),
          }));
      },
    } as unknown as BatchedReader;
  }
}

let chain: Chain;
beforeEach(async () => {
  await emptyTables(db);
  chain = new Chain();
});
const run = (start = 1_901n) => indexOnce(db, chain.reader(), start);
const seen = async (a: Address) => (await history(db, a, null)).items;

it("records a payment from the log itself, to the last digit, for both sides", async () => {
  chain.create(ADA, 1_910n);
  chain.create(SHOP, 1_911n);
  const tx = chain.pay(ADA, SHOP, HUGE, 1_920n);
  chain.move(CASH.usdc, ADA, SHOP, HUGE, 1_920n, tx);
  await run();
  expect(await seen(ADA)).toMatchObject([
    { kind: "paid", rawAmount: HUGE.toString(), other: SHOP, finality: "safe", timeMs: 1_700_001_920_000, txHash: tx },
  ]);
  expect(await seen(SHOP)).toMatchObject([{ kind: "received", rawAmount: HUGE.toString(), other: ADA }]);
  expect((await payments(db, word(7))).payments).toMatchObject([{ payer: ADA, recipient: SHOP, token: CASH.usdc }]);
});

it("TC7.1 ignores a payment event from a contract that isn't a Pouch account", async () => {
  chain.create(ADA, 1_910n);
  chain.pay(OTHER, ADA, 5n, 1_920n);
  await run();
  expect((await payments(db, word(7))).payments).toEqual([]);
});

it("shows money from outside, but never an unlisted token", async () => {
  chain.create(ADA, 1_910n);
  chain.move(apple.token, OTHER, ADA, 9n, 1_930n);
  chain.move(`0x${"fa".repeat(20)}`, OTHER, ADA, 9n, 1_931n);
  await run();
  expect(await seen(ADA)).toMatchObject([{ kind: "received", token: apple.token }]);
});

it("reading the same blocks again changes nothing", async () => {
  chain.create(ADA, 1_910n);
  chain.pay(ADA, SHOP, 5n, 1_990n);
  await run();
  await run();
  await run();
  expect(await seen(ADA)).toHaveLength(1);
});

it("TC7.4 catches up after missed runs, 100 blocks at a time, missing nothing", async () => {
  chain.create(ADA, 1_901n);
  await run();
  chain.head = 4_000n;
  chain.safe = 3_950n;
  const blocks = [1_951n, 2_050n, 2_450n, 2_451n, 3_000n, 3_950n, 3_951n, 3_998n];
  for (const [i, b] of blocks.entries()) chain.pay(ADA, SHOP, 5n, b, { id: word(100 + i) });
  let runs = 0;
  while ((await readCursor(db))?.read_to !== 3_998 && runs < 20) {
    await run();
    runs++;
  }
  expect(runs).toBe(5);
  expect(chain.widest).toBe(100n);
  expect((await seen(ADA)).map((i) => BigInt(i.block)).reverse()).toEqual(blocks);
});

it("finds a payment that a lagging node left out the first time", async () => {
  chain.create(ADA, 1_910n);
  await run();
  chain.pay(ADA, SHOP, 5n, 1_990n);
  chain.head += 60n;
  chain.safe += 60n;
  await run();
  expect(await seen(ADA)).toHaveLength(1);
});

it("TC7.5 a payment that the chain undid disappears, and one that moved is corrected", async () => {
  chain.create(ADA, 1_910n);
  const gone = chain.pay(ADA, SHOP, 5n, 1_980n, { id: word(1) });
  chain.pay(ADA, SHOP, 6n, 1_981n, { id: word(2) });
  await run();
  expect(await seen(ADA)).toHaveLength(2);
  chain.fork = 1n;
  chain.forkedAt = 1_970n;
  chain.logs = chain.logs.filter((l) => l.transactionHash !== gone);
  for (const l of chain.logs) if (l.blockNumber === 1_981n) l.blockNumber = 1_985n;
  await run();
  expect(await seen(ADA)).toMatchObject([{ paymentId: word(2), block: 1_985 }]);
});

it("goes back to the final point when even a safe block was replaced", async () => {
  chain.create(ADA, 1_910n);
  const gone = chain.pay(ADA, SHOP, 5n, 1_940n);
  await run();
  expect((await seen(ADA))[0]?.finality).toBe("safe");
  chain.fork = 1n;
  chain.forkedAt = 1_930n;
  chain.logs = chain.logs.filter((l) => l.transactionHash !== gone);
  const first = await run();
  expect(first).toMatchObject({ reorg: true, from: 1_001n, to: 1_500n });
  await run();
  await run();
  expect(await seen(ADA)).toEqual([]);
});

it("an account that signed in before it existed is watched, and the gap is admitted", async () => {
  await run();
  await db.batch([watch(db, ADA, 0)]);
  chain.head = 2_600n;
  chain.safe = 2_550n;
  chain.move(CASH.usdc, OTHER, ADA, 5n, 2_510n);
  await run();
  await run();
  const h = await history(db, ADA, null);
  expect(h.items).toHaveLength(1);
  expect(h.covers).toEqual({ from: 1_998 + 501, to: 2_598 });
});

it("pages through a long history without losing or repeating anything", async () => {
  chain.create(ADA, 1_902n);
  for (let i = 0; i < 120; i++) chain.pay(ADA, SHOP, 5n, 1_910n + BigInt(i % 7), { id: word(500 + i) });
  await run();
  const ids: string[] = [];
  let next: string | null = null;
  do {
    const page = await history(db, ADA, next);
    ids.push(...page.items.map((i) => i.id));
    next = page.next;
  } while (next);
  expect(ids).toHaveLength(120);
  expect(new Set(ids).size).toBe(120);
});

it("a normal run searches X Layer twice for each 100 blocks, however many accounts there are", async () => {
  await db.batch(Array.from({ length: 900 }, (_, i) => watch(db, `0x${(i + 1).toString(16).padStart(40, "0")}`, 0)));
  chain.head = 1_960n;
  await run();
  expect(chain.searches).toBe(2);
});

const key = signerFromSeed(new Uint8Array(32).fill(9));
async function asked(reusable: boolean) {
  const r: PaymentRequest = {
    salt: word(3),
    recipient: SHOP,
    amountType: AMOUNT.fixedUsd,
    usdMicros: 5_000_000n,
    rawAmount: 0n,
    receiveTokens: ANY_DOLLAR,
    reference: noteHash("Lunch"),
    expiry: 1_900_000_000n,
    reusable,
    acceptStockWhenClosed: false,
  };
  const id = requestId(r);
  const box = new RequestBox(memory());
  const env = { DB: db, REQUESTS: { idFromName: (n: string) => n, get: () => box } } as unknown as Env;
  const signed = {
    request: r,
    note: "Lunch",
    recoveryHash: word(1),
    publicKey: toHex(key.publicKey),
    signature: signRequest(key, r),
  };
  const kept = {
    signed: JSON.parse(toWire(signed)),
    cancelHash: word(4),
    expiry: 1_900_000_000,
    cancelled: false,
    payments: [],
  };
  await box.fetch(new Request("https://x/", { method: "POST", body: JSON.stringify({ do: "create", kept }) }));
  await db
    .prepare("INSERT INTO payment_request VALUES (?1, ?2, ?3, ?4)")
    .bind(id, SHOP, reusable ? 1 : 0, 1)
    .run();
  const state = async () =>
    ((await (await box.fetch(new Request("https://x/"))).json()) as { payments: unknown[] }).payments;
  return { r, id, env, state };
}

it.each([false, true])("TC7.3 settles a request whose payer closed the app (reusable: %s)", async (reusable) => {
  const { r, id, env, state } = await asked(reusable);
  chain.create(ADA, 1_910n);
  const tx = chain.pay(ADA, SHOP, 5_000_000n, 1_990n, { id: requestPaymentId(id, r, ADA, 4n), nonce: 4n });
  for (let i = 0; i < 2; i++) await settleRequests(env, (await run())?.rows ?? []);
  expect(await state()).toEqual([{ txHash: tx, payer: ADA, amount: "5000000" }]);
});

it("a cent paid with a request's ID doesn't settle it", async () => {
  const { r, id, env, state } = await asked(false);
  chain.create(ADA, 1_910n);
  chain.pay(ADA, SHOP, 10_000n, 1_920n, { id: requestPaymentId(id, r, ADA, 0n) });
  chain.pay(ADA, SHOP, 5_000_000n, 1_921n, { id: requestPaymentId(id, r, ADA, 0n), token: apple.token });
  expect(await settleRequests(env, (await run())?.rows ?? [])).toBe(0);
  expect(await state()).toEqual([]);
});

it("the daily clean-up removes what expired and keeps the history", async () => {
  chain.create(ADA, 1_910n);
  chain.pay(ADA, SHOP, 5n, 1_920n);
  await run();
  await db.batch([
    db.prepare("INSERT INTO session VALUES ('old', ?1, 10), ('new', ?1, 9000)").bind(ADA),
    db.prepare("INSERT INTO sign_in_nonce VALUES (?1, 10)").bind(word(1)),
  ]);
  await cleanUp(db, 5_000);
  expect((await db.prepare("SELECT token_hash FROM session").all()).results).toEqual([{ token_hash: "new" }]);
  expect(await seen(ADA)).toHaveLength(1);
});
