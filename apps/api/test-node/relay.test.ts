import {
  accountAddress,
  accountCode,
  CASH,
  FACTORY_ADDRESS,
  IMPLEMENTATION_ADDRESS,
  MULTICALL3,
  quantumAccountAbi,
  type RelayConversion,
  type RelayPayment,
  type RelaySale,
  STEP,
  STOCKS,
  toWire,
} from "@app/shared";
import { encodeErrorResult } from "viem";
import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { RequestBox, Sender } from "../src/index";
import { memory } from "./memory";
import { answerChecks } from "./multicall";
import { type Setup, serve, whole } from "./server";

const TOO_MUCH_STOCK = encodeErrorResult({ abi: quantumAccountAbi, errorName: "TooMuchStock", args: [2n, 1n] });
const CODE = accountCode(IMPLEMENTATION_ADDRESS);
const FEE_TO = "0x0000000000000000000000000000000000fee501";
const env: Setup = {
  APP_ORIGIN: "https://app.example",
  RPC_URL: "https://rpc.example",
  FEE_TO,
  INDEX_FROM: "",
  // Out of order on purpose: nothing about money may need it.
  DB: {
    prepare: () => {
      throw new Error("no database");
    },
    batch: () => Promise.reject(new Error("no database")),
  },
  RELAYER_PRIVATE_KEY: `0x${"11".repeat(32)}`,
  REQUESTS: { idFromName: () => "", get: () => new RequestBox(memory()) },
  SENDER: { idFromName: () => "", get: () => new Sender(memory(), env) },
};
const body = (over: Partial<RelayPayment["payment"]> = {}): RelayPayment => ({
  signerHash: `0x${"01".repeat(32)}`,
  recoveryHash: `0x${"02".repeat(32)}`,
  payment: {
    token: CASH.usdg,
    to: "0x0000000000000000000000000000000000540b01",
    amount: 1_000_000n,
    fee: 5_000n,
    feeTo: FEE_TO,
    paymentId: `0x${"03".repeat(32)}`,
    nonce: 0n,
    deadline: 2_000_000_000n,
    ...over,
  },
  publicKey: `0x${"04".repeat(1952)}`,
  signature: `0x${"05".repeat(3309)}`,
});
const post = async (payload: string, e: typeof env & { LIMITER?: object } = env, route = "pay") => {
  const request = new Request(`https://api.example/v1/relay/${route}`, { method: "POST", body: payload });
  const res = await serve(request, e as never);
  return {
    status: res.status,
    body: (await res.json()) as { txHash?: string; error?: { code: string; message: string } },
  };
};

interface Asked {
  id: number;
  method: string;
  params: [{ to: string; data: `0x${string}` }];
}
/** A node that answers each method, and records what was asked. */
function node(answers: Record<string, unknown> & { checks?: { paused?: boolean; listed?: boolean } }) {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
    const { id, method, params } = JSON.parse(init.body) as Asked;
    asked.push(method);
    const checks = method === "eth_call" && params[0].to.toLowerCase() === MULTICALL3 && answers.checks;
    const a = checks ? answerChecks(params[0].data, checks) : answers[method];
    return Response.json(
      a instanceof Error
        ? { jsonrpc: "2.0", id, error: { code: 3, message: "execution reverted", data: a.message } }
        : { jsonrpc: "2.0", id, result: a },
    );
  });
  return asked;
}
afterEach(() => vi.unstubAllGlobals());

describe("relayer", () => {
  it("refuses unreadable, oversized, unknown-token and underpaid payments before touching the chain", async () => {
    const asked = node({});
    expect((await post("{")).body.error?.code).toBe("BAD_REQUEST");
    expect((await post("x".repeat(20_001))).status).toBe(413);
    expect((await post(toWire({ ...body(), signature: "0x00" }))).body.error?.code).toBe("BAD_REQUEST");
    expect((await post(toWire(body({ token: FEE_TO })))).body.error?.code).toBe("TOKEN_NOT_ALLOWED");
    expect((await post(toWire(body({ fee: 4_999n })))).body.error?.code).toBe("FEE_TOO_LOW");
    expect((await post(toWire(body({ feeTo: CASH.usdc })))).body.error?.code).toBe("FEE_TOO_LOW");
    expect(asked).toEqual([]);
  });

  const saleBody = (over: Partial<RelaySale["sale"]> = {}): RelaySale => {
    const { payment, ...signed } = body();
    const { token: _, ...rest } = payment;
    const s = STOCKS[0];
    if (!s) throw new Error("no stocks");
    const sale = { ...rest, stock: s.token, maxSold: 1n, pool: s.pool, cash: CASH[s.poolCash], ...over };
    return { ...signed, sale };
  };
  it("sells only a listed stock in its own pool, and says when the price moved", async () => {
    const asked = node({ eth_getCode: CODE, eth_call: new Error(TOO_MUCH_STOCK) });
    const code = async (b: RelaySale) => (await post(toWire(b), env, "sell")).body.error?.code;
    expect(await code(saleBody({ pool: STOCKS[1]?.pool as `0x${string}` }))).toBe("TOKEN_NOT_ALLOWED");
    expect(await code(saleBody({ cash: CASH.usdt0 }))).toBe("TOKEN_NOT_ALLOWED");
    expect(await code(saleBody({ stock: CASH.usdg }))).toBe("TOKEN_NOT_ALLOWED");
    expect(await code(saleBody({ fee: 4_999n }))).toBe("FEE_TOO_LOW");
    expect(asked).toEqual([]);
    expect(await code(saleBody())).toBe("PRICE_MOVED");
    expect(asked).not.toContain("eth_sendRawTransaction");
  });

  /** A node and an issuer: 1 share is $250 and 1 token is 1 share. */
  function market(code = "0x") {
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string | URL, init: { body: string }) => {
      if (String(url).includes("backed.fi")) return new Response('{"quote":250}');
      const { id, method, params } = JSON.parse(init.body) as { id: number; method: string; params: [{ to: string }] };
      if (method === "eth_getCode") return Response.json({ jsonrpc: "2.0", id, result: CODE });
      if (method === "eth_call" && STOCKS.some((s) => s.token === params[0].to.toLowerCase())) {
        return Response.json({ jsonrpc: "2.0", id, result: `0x${(10n ** 18n).toString(16).padStart(64, "0")}` });
      }
      asked.push(method);
      return Response.json({ jsonrpc: "2.0", id, error: { code: 3, message: "execution reverted", data: code } });
    });
    return asked;
  }
  /** Swaps 1 Apple ($250) for Tesla ($250), fee $1.25. */
  const swapBody = (
    over: Partial<RelayConversion["conversion"]> = {},
    first: object = {},
    last: object = {},
  ): RelayConversion => {
    const { payment, ...signed } = body();
    const [a, t] = ["AAPLx", "TSLAx"].map((x) => STOCKS.find((s) => s.ticker === x)) as [never, never];
    const [apple, tesla] = [a, t] as [(typeof STOCKS)[number], (typeof STOCKS)[number]];
    const one = 10n ** 18n;
    const sell = { action: STEP.sell, tokenOut: CASH.usdc, amountOut: 248_000_000n };
    const conversion = {
      ...payment,
      steps: [
        { ...sell, pool: apple.pool, tokenIn: apple.token, amountIn: one, ...first },
        {
          action: STEP.sell,
          pool: tesla.pool,
          tokenIn: CASH.usdc,
          tokenOut: tesla.token,
          amountIn: 0n,
          amountOut: (one * 98n) / 100n,
          ...last,
        },
      ],
      token: tesla.token,
      to: accountAddress(FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS, signed.signerHash, signed.recoveryHash),
      amount: (one * 98n) / 100n,
      feeToken: CASH.usdc,
      fee: 1_250_000n,
      ...over,
    };
    return { ...signed, conversion };
  };
  it("checks every step of a swap: token, pool, fee and price, the middle ones too", async () => {
    const asked = market("0x5cd5d233"); // BadSignature()
    const code = async (b: RelayConversion) => (await post(toWire(b), env, "convert")).body.error?.code;
    expect(await code(swapBody())).toBe("SIGNATURE_INVALID"); // every check passed; only the chain refused it
    expect(asked.length).toBeGreaterThan(0);
    asked.length = 0;
    expect(await code(swapBody({}, { pool: STOCKS[1]?.pool }))).toBe("TOKEN_NOT_ALLOWED");
    expect(await code(swapBody({}, { tokenOut: CASH.usdt0 }))).toBe("TOKEN_NOT_ALLOWED");
    expect(await code(swapBody({}, { action: STEP.wrap }))).toBe("TOKEN_NOT_ALLOWED");
    expect(await code(swapBody({ token: FEE_TO }))).toBe("TOKEN_NOT_ALLOWED");
    expect(await code(swapBody({ fee: 1_000_000n }))).toBe("FEE_TOO_LOW");
    expect(await code(swapBody({ feeTo: CASH.usdc }))).toBe("FEE_TOO_LOW");
    expect(await code(swapBody({ feeToken: STOCKS[0]?.token as `0x${string}` }))).toBe("FEE_TOO_LOW");
    expect(await code(swapBody({}, { amountOut: 240_000_000n }))).toBe("PRICE_MOVED");
    expect(await code(swapBody({}, {}, { amountOut: 1n }))).toBe("PRICE_MOVED");
    expect((await post(toWire(swapBody({ steps: [] })), env, "convert")).body.error?.code).toBe("BAD_REQUEST");
    expect(asked).toEqual([]);
  });

  it("never sends to a token, a pool or Pouch's own contracts, whichever way it is paid", async () => {
    const asked = node({});
    const pool = STOCKS[0]?.pool as `0x${string}`;
    for (const to of [CASH.usdc, pool, FACTORY_ADDRESS]) {
      expect((await post(toWire(body({ to })))).body.error?.code).toBe("RECIPIENT_NOT_ALLOWED");
      expect((await post(toWire(saleBody({ to })), env, "sell")).body.error?.code).toBe("RECIPIENT_NOT_ALLOWED");
      expect((await post(toWire(swapBody({ to })), env, "convert")).body.error?.code).toBe("RECIPIENT_NOT_ALLOWED");
    }
    expect((await post(toWire(body()), { ...env, FEE_TO: CASH.usdc })).status).toBe(503);
    expect(asked).toEqual([]);
  });

  it("passes on the issuer's price exactly, cut to 8 decimals, for listed stocks only", async () => {
    const get = async (t: string) =>
      (await serve(new Request(`https://api.example/v1/relay/price/${t}`), env as never)).json();
    vi.stubGlobal("fetch", async () => new Response('{"quote":340.123456789}'));
    expect(await get("AAPLx")).toEqual({ shareE8: "34012345678" });
    expect(await get("../x")).toMatchObject({ error: { code: "NOT_FOUND" } });
    vi.stubGlobal("fetch", async () => new Response("{}"));
    expect(await get("AAPLx")).toMatchObject({ error: { code: "UNPRICED" } });
  });

  it("never submits a payment the contract would refuse, and says why", async () => {
    const asked = node({ eth_getCode: CODE, eth_call: new Error("0x5cd5d233") }); // BadSignature()
    expect((await post(toWire(body()))).body.error?.code).toBe("SIGNATURE_INVALID");
    expect(asked).not.toContain("eth_sendRawTransaction");
  });

  it("never says nothing moved once the payment may have been sent (R20)", async () => {
    const ready = {
      eth_getCode: CODE,
      eth_call: "0x",
      checks: {},
      eth_estimateGas: "0x186a0",
      eth_chainId: "0xc4",
      eth_getTransactionCount: "0x0",
      eth_gasPrice: "0x1",
      eth_maxPriorityFeePerGas: "0x1",
      eth_getBlockByNumber: { number: "0x64", baseFeePerGas: "0x1", timestamp: "0x3e8", transactions: [] },
    };
    const asked = node(ready);
    const answered = fetch;
    // The node takes the transaction, and then its answer never arrives.
    vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
      const answer = await answered(url, init);
      if (init.body.includes("eth_sendRawTransaction")) throw new TypeError("connection lost");
      return answer;
    });
    const { status, body: said } = await post(toWire(body()));
    expect(asked.filter((m) => m === "eth_sendRawTransaction")).toHaveLength(1);
    expect(status).toBe(502);
    expect(said.error?.code).toBe("UNCONFIRMED");
    expect(said.error?.message).not.toContain("No money has moved");
    expect(said.error?.message).toContain("Activity");
  });

  it("says why in words when a stock is paused or someone is on the issuer's list, and sends nothing", async () => {
    const stock = { token: STOCKS[0]?.xStock as `0x${string}` };
    const said = async (checks: object, over = {}) => {
      const asked = node({ eth_getCode: CODE, eth_call: "0x", eth_estimateGas: "0x186a0", checks });
      const { body: b } = await post(toWire(body(over)));
      expect(asked).not.toContain("eth_sendRawTransaction");
      return b.error?.code;
    };
    expect(await said({ paused: true }, stock)).toBe("MARKET_PAUSED");
    expect(await said({ listed: true })).toBe("ACCOUNT_BLOCKED");
    // Dollars could move, but the list couldn't be read.
    const asked = node({ eth_getCode: CODE, eth_call: "0x", eth_estimateGas: "0x186a0" });
    expect((await post(toWire(body()))).body.error?.code).toBe("NETWORK");
    expect(asked).not.toContain("eth_sendRawTransaction");
  });

  it("doesn't trade for people where xStocks aren't offered, but still lets them move money", async () => {
    const asked = node({});
    const from = async (country: string, route: string, payload: string) => {
      const headers = { "cf-ipcountry": country };
      const request = new Request(`https://api.example/v1/relay/${route}`, { method: "POST", body: payload, headers });
      const res = await serve(request, env);
      return ((await res.json()) as { error?: { code: string } }).error?.code;
    };
    for (const country of ["US", "PR", "GB", "CA", "AU", "KP"]) {
      expect(await from(country, "sell", toWire(saleBody()))).toBe("REGION_NOT_SUPPORTED");
      expect(await from(country, "convert", "{}")).toBe("REGION_NOT_SUPPORTED");
    }
    expect(asked).toEqual([]);
    expect(await from("US", "pay", "{}")).toBe("BAD_REQUEST");
    expect(await from("NG", "sell", "{}")).toBe("BAD_REQUEST");
  });

  it("says when it needs attention, without saying how much it holds", async () => {
    const now = Math.floor(Date.now() / 1_000);
    const block = (age: number) => ({ number: "0x64", timestamp: `0x${(now - age).toString(16)}`, transactions: [] });
    const ask = async (balance: string, age = 0, code = CODE) => {
      node({ eth_getBalance: balance, eth_getBlockByNumber: block(age), eth_getCode: code });
      const res = await serve(new Request("https://api.example/v1/health"), env);
      return { status: res.status, ...((await res.json()) as object) };
    };
    const on = { relayer: "enough", xlayer: "running", contract: "live" };
    const fine = { status: 200, ok: true, ...on, index: "off", feeTo: FEE_TO };
    expect(await ask("0x38d7ea4c68000")).toEqual(fine);
    expect(await ask("0x38d7ea4c67fff")).toMatchObject({ status: 503, ok: false, relayer: "low" });
    expect(await ask("0x38d7ea4c68000", 120)).toMatchObject({ status: 503, xlayer: "behind" });
    expect(await ask("0x38d7ea4c68000", 0, "0x" as typeof CODE)).toMatchObject({ status: 503, contract: "missing" });
  });

  it("refuses more than $250 at once, whoever asks", async () => {
    const asked = node({});
    const over = { amount: 250_000_001n, fee: 1_250_001n };
    expect((await post(toWire(body(over)))).body.error?.code).toBe("LIMIT_REACHED");
    expect((await post(toWire(saleBody(over)), env, "sell")).body.error?.code).toBe("LIMIT_REACHED");
    expect(asked).toEqual([]);
  });

  it("recovers only real Pouch accounts, and creates one only from its own keys", async () => {
    const [signerHash, recoveryHash] = [body().signerHash, body().recoveryHash];
    const account = accountAddress(FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS, signerHash, recoveryHash);
    const start = {
      account,
      recoveryHash,
      newSignerHash: signerHash,
      recoveryNonce: 0n,
      deadline: 2_000_000_000n,
      publicKey: `0x${"04".repeat(32)}`,
      signature: `0x${"05".repeat(7856)}`,
    };
    const code = async (b: object, route: string) => (await post(toWire(b), env, route)).body.error?.code;
    let asked = node({ eth_getCode: "0x60", eth_call: "0x" });
    expect(await code(start, "recovery/start")).toBe("NOT_FOUND");
    expect(await code({ account }, "recovery/finish")).toBe("NOT_FOUND");
    expect(await code({ ...body(), account }, "pay")).toBe("NOT_FOUND");
    expect(asked).not.toContain("eth_call");
    // Not onchain yet: it needs the keys that make this very address.
    asked = node({ eth_getCode: "0x", eth_call: new Error("0x5cd5d233") });
    expect(await code(start, "recovery/start")).toBe("NOT_FOUND");
    expect(await code({ ...start, signerHash: recoveryHash }, "recovery/start")).toBe("NOT_FOUND");
    expect(asked).not.toContain("eth_call");
    expect(await code({ ...start, signerHash }, "recovery/start")).toBe("SIGNATURE_INVALID");
    expect(asked).toContain("eth_call");
    expect(asked).not.toContain("eth_sendRawTransaction");
  });

  it("isn't open until it has a fee address and a key, and limits callers", async () => {
    node({});
    expect((await post(toWire(body()), { ...env, RELAYER_PRIVATE_KEY: "" })).status).toBe(503);
    expect((await post(toWire(body()), { ...env, FEE_TO: "" })).status).toBe(503);
    const LIMITER = { limit: async () => ({ success: false }) };
    expect((await post(toWire(body()), { ...env, LIMITER })).status).toBe(429);
  });

  it("answers what is light at the front, and hands over only what may pass", async () => {
    node({});
    const all = whole(env);
    const handed: string[] = [];
    const desk = (r: Request) => {
      handed.push(new URL(r.url).pathname);
      return all.DESK.get("" as never).fetch(r);
    };
    const front = { ...all, DESK: { idFromName: () => "", get: () => ({ fetch: desk }) } };
    const ask = async (path: string, init?: RequestInit, e = front) =>
      (await worker.fetch(new Request(`https://api.example${path}`, init), e)).status;
    const payment = { method: "POST", body: "{}" };
    expect(await ask("/v1/relay")).toBe(200);
    expect(await ask("/v1/push")).toBe(200);
    expect(await ask("/wp-login.php")).toBe(404);
    expect(await ask("/v1/relay/pay", { method: "OPTIONS" })).toBe(204);
    expect(await ask("/v1/relay/sell", { ...payment, headers: { "cf-ipcountry": "US" } })).toBe(451);
    const LIMITER = { limit: async () => ({ success: false }) };
    expect(await ask("/v1/relay/pay", payment, { ...front, LIMITER })).toBe(429);
    expect(handed).toEqual([]);
    expect(await ask("/v1/relay/pay", payment)).toBe(400);
    expect(await ask("/v1/nothing")).toBe(404);
    expect(handed).toEqual(["/v1/relay/pay", "/v1/nothing"]);
  });

  it("does the timed work in its own object, and fails out loud", async () => {
    const all = whole(env);
    const crons: string[] = [];
    const clock = async (r: Request) => {
      crons.push(await r.text());
      return new Response(null, { status: 204 });
    };
    await worker.scheduled(
      { cron: "* * * * *" },
      { ...all, CLOCK: { idFromName: () => "", get: () => ({ fetch: clock }) } },
    );
    expect(crons).toEqual(["* * * * *"]);
    await expect(worker.scheduled({ cron: "10 0 * * *" }, all)).rejects.toThrow("no database");
  });

  it("tries a payment before sending it without needing the relayer's key", async () => {
    const tried: object[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      const { id, method, params } = JSON.parse(init.body) as Asked;
      const checks = method === "eth_call" && params[0].to.toLowerCase() === MULTICALL3;
      if (method === "eth_call" && !checks) tried.push(params[0]);
      const result = checks ? answerChecks(params[0].data, {}) : method === "eth_getCode" ? CODE : "0x";
      return Response.json({ jsonrpc: "2.0", id, result: method === "eth_estimateGas" ? "0x186a0" : result });
    });
    const sent: { to: string; data: string; gas: string }[] = [];
    const SENDER = {
      idFromName: () => "",
      get: () => ({
        fetch: async (r: Request) => {
          sent.push((await r.json()) as (typeof sent)[number]);
          return Response.json({ txHash: `0x${"ab".repeat(32)}` });
        },
      }),
    };
    const { status } = await post(toWire(body()), { ...env, RELAYER_PRIVATE_KEY: "only the sender reads it", SENDER });
    expect(status).toBe(200);
    expect(tried).toHaveLength(1);
    expect(tried[0]).not.toHaveProperty("from");
    // What was tried is exactly what is sent, with a fifth more gas than it needed.
    expect(sent).toEqual([{ ...tried[0], gas: "120000" }]);
  });

  it("answers browsers from the wallet's origin only", async () => {
    const res = await serve(new Request("https://api.example/v1/relay"), env as never);
    expect(res.headers.get("access-control-allow-origin")).toBe("https://app.example");
    expect(await res.json()).toEqual({ ok: true, feeTo: FEE_TO });
  });
});
