import {
  type Address,
  AMOUNT,
  ANY_DOLLAR,
  accountAddress,
  accountCode,
  CASH,
  type CreateRequest,
  FACTORY_ADDRESS,
  IMPLEMENTATION_ADDRESS,
  keyHash,
  noteHash,
  quantumAccountAbi,
  requestId,
  requestPaymentId,
  signerFromSeed,
  signRequest,
  toWire,
} from "@app/shared";
import { encodeAbiParameters, encodeEventTopics, type Hex, keccak256, toHex } from "viem";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../src/env";
import worker, { RequestBox } from "../src/index";
import { memory } from "./memory";

const key = signerFromSeed(new Uint8Array(32).fill(7));
const recoveryHash: Hex = `0x${"0a".repeat(32)}`;
const signerHash = keyHash(key.publicKey);
const recipient = accountAddress(FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS, signerHash, recoveryHash).toLowerCase();
const cancelKey: Hex = `0x${"cc".repeat(32)}`;
const CODE = accountCode(IMPLEMENTATION_ADDRESS);
const PAYER = `0x${"ab".repeat(20)}` as Address;
const TX: Hex = `0x${"77".repeat(32)}`;
const YES = `0x${"0".repeat(63)}1`;
const soon = () => BigInt(Math.floor(Date.now() / 1_000)) + 86_400n;

let boxes: Map<string, { box: RequestBox; state: ReturnType<typeof memory> }>;
let env: Env;
beforeEach(() => {
  boxes = new Map();
  const get = (id: string) => {
    let b = boxes.get(id);
    if (!b) {
      const state = memory();
      b = { state, box: new RequestBox(state) };
      boxes.set(id, b);
    }
    return b.box;
  };
  env = {
    APP_ORIGIN: "https://app.example",
    RPC_URL: "https://rpc.example",
    FEE_TO: "",
    INDEX_FROM: "",
    // Out of order on purpose: nothing about money may need it.
    DB: {
      prepare: () => {
        throw new Error("no database");
      },
      batch: () => Promise.reject(new Error("no database")),
    },
    RELAYER_PRIVATE_KEY: `0x${"11".repeat(32)}`,
    REQUESTS: { idFromName: (n) => n, get: get as never },
    SENDER: { idFromName: () => "", get: () => ({ fetch: async () => Response.json({}) }) },
  };
});
afterEach(() => vi.unstubAllGlobals());

const make = (over: Partial<CreateRequest["request"]> = {}): CreateRequest => {
  const request = {
    salt: `0x${"01".repeat(32)}` as Hex,
    recipient: recipient as Address,
    amountType: AMOUNT.fixedUsd,
    usdMicros: 5_000_000n,
    rawAmount: 0n,
    receiveTokens: [...ANY_DOLLAR],
    reference: noteHash("Tea"),
    expiry: soon(),
    reusable: false,
    acceptStockWhenClosed: false,
    ...over,
  };
  const signature = signRequest(key, request);
  return {
    request,
    note: "Tea",
    recoveryHash,
    publicKey: toHex(key.publicKey),
    signature,
    cancelHash: keccak256(cancelKey),
  };
};

function node(answers: Record<string, unknown>) {
  vi.stubGlobal("fetch", async (_: string, init: { body: string }) => {
    const { id, method, params } = JSON.parse(init.body);
    const a = answers[method];
    return Response.json({ jsonrpc: "2.0", id, result: typeof a === "function" ? a(params) : a });
  });
}
const send = async (path: string, body?: unknown) => {
  const init = body ? { method: "POST", body: toWire(body) } : {};
  const res = await worker.fetch(new Request(`https://api.example/v1/requests${path}`, init), env);
  // biome-ignore lint/suspicious/noExplicitAny: whatever the worker answered
  return { status: res.status, body: (await res.json()) as any };
};

/** What a payment of this request leaves on X Layer. */
function receipt(c: CreateRequest, over: { to?: Address; amount?: bigint; from?: Address } = {}) {
  const id = requestId(c.request);
  const paymentId = requestPaymentId(id, c.request, PAYER, 4n);
  const args = { paymentId, token: CASH.usdc, to: over.to ?? c.request.recipient };
  const log = {
    address: over.from ?? PAYER,
    topics: encodeEventTopics({ abi: quantumAccountAbi, eventName: "Paid", args }),
    data: encodeAbiParameters(
      [{ type: "uint256" }, { type: "uint256" }, { type: "address" }, { type: "uint256" }],
      [over.amount ?? c.request.usdMicros, 1n, PAYER, 4n],
    ),
    logIndex: "0x0",
    transactionIndex: "0x0",
    blockNumber: "0x1",
    blockHash: TX,
    transactionHash: TX,
    removed: false,
  };
  return { transactionHash: TX, blockNumber: "0x1", blockHash: TX, status: "0x1", logs: [log], type: "0x2" };
}

describe("payment requests", () => {
  it("keeps a signed request and gives it back as it was, until a week after it expires", async () => {
    node({ eth_getCode: "0x", eth_call: YES });
    const c = make();
    const id = requestId(c.request);
    expect(await send("", c)).toEqual({ status: 200, body: { requestId: id } });
    const { cancelHash: _, ...signed } = c;
    const got = await send(`/${id}`);
    expect(got.body).toEqual({ signed: JSON.parse(toWire(signed)), cancelled: false, payments: [] });
    expect(JSON.stringify(got.body)).not.toContain(c.cancelHash.slice(2));
    const kept = boxes.get(id);
    expect(kept?.state.alarms).toEqual([Number(c.request.expiry) * 1_000 + 7 * 86_400_000]);
    await kept?.box.alarm();
    expect((await send(`/${id}`)).status).toBe(404);
  });

  it("refuses one its recipient didn't sign, or that stays open too long", async () => {
    node({ eth_getCode: "0x", eth_call: YES });
    const c = make();
    const code = async (x: CreateRequest) => (await send("", x)).body.error?.code;
    expect(await code({ ...c, note: "Coffee" })).toBe("REQUEST_SIGNATURE_INVALID");
    expect(await code(make({ recipient: PAYER }))).toBe("REQUEST_SIGNATURE_INVALID");
    expect(await code(make({ expiry: 1n }))).toBe("BAD_REQUEST");
    expect(await code(make({ expiry: soon() + 31n * 86_400n }))).toBe("BAD_REQUEST");
    // X Layer's verifier says no.
    node({ eth_getCode: "0x", eth_call: `0x${"0".repeat(64)}` });
    expect(await code(c)).toBe("REQUEST_SIGNATURE_INVALID");
    expect(boxes.size).toBe(0);
  });

  it("lets only the device that made it cancel it", async () => {
    node({ eth_getCode: "0x", eth_call: YES });
    const c = make();
    const id = requestId(c.request);
    await send("", c);
    // Sending it again with another secret doesn't take over the right to cancel.
    await send("", { ...c, cancelHash: keccak256(TX) });
    expect((await send(`/${id}/cancel`, { cancelKey: TX })).status).toBe(404);
    expect((await send(`/${id}`)).body.cancelled).toBe(false);
    expect((await send(`/${id}/cancel`, { cancelKey })).body.cancelled).toBe(true);
  });

  it("is marked paid only by a real payment of exactly this request, and once", async () => {
    const c = make();
    const id = requestId(c.request);
    node({ eth_getCode: "0x", eth_call: YES });
    await send("", c);
    const paid = async (r: object | null, code: string = CODE) => {
      node({ eth_getTransactionReceipt: r, eth_getCode: code });
      return send(`/${id}/paid`, { txHash: TX });
    };
    expect((await paid(null)).body.error.code).toBe("UNCONFIRMED");
    expect((await paid(receipt(c, { amount: 4_999_999n }))).body.error.code).toBe("NOT_PAID");
    expect((await paid(receipt(c, { to: PAYER }))).body.error.code).toBe("NOT_PAID");
    // A contract that only pretends to be a Pouch account.
    expect((await paid(receipt(c), "0x6001")).body.error.code).toBe("NOT_PAID");
    expect((await send(`/${id}`)).body.payments).toEqual([]);
    const payments = [{ txHash: TX, payer: PAYER, amount: "5000000" }];
    expect((await paid(receipt(c))).body.payments).toEqual(payments);
    expect((await paid(receipt(c))).body.payments).toEqual(payments);
  });

  it("says so when there is no such request", async () => {
    node({});
    expect((await send(`/${TX}`)).status).toBe(404);
    expect((await send(`/${TX}/cancel`, { cancelKey })).status).toBe(404);
    expect((await send("/abc")).status).toBe(404);
  });
});
