/** What the wallet does when something it depends on fails (plan 16.2, technical.md R14, R20, R22). */

import { CASH, PouchApiError, RelayInfoSchema, RelayResultSchema, STOCKS, signerFromSeed } from "@app/shared";
import { BaseError, type Hex } from "viem";
import { afterEach, describe, expect, it, vi } from "vitest";
import { client, patientFetch } from "../src/lib/chain";
import type { Order } from "../src/lib/order";
import { retry } from "../src/lib/queryClient";
import {
  call,
  confirmPayment,
  finishRecovery,
  maybeSent,
  prepareFromSeveral,
  preparePayment,
  prepareSale,
  submitOrder,
} from "../src/lib/relay";
import type { StoredAccount } from "../src/lib/vault";

const FEE_TO = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_FEE_TO = "0x0000000000000000000000000000000000fee501";
  return process.env.NEXT_PUBLIC_FEE_TO;
});
const me = "0x00000000000000000000000000000000000000aa";
const to = "0x0000000000000000000000000000000000540b01";
const hash: Hex = `0x${"07".repeat(32)}`;
const stock = STOCKS[0] as (typeof STOCKS)[number];
/** Monday 4 January 2027, 16:00 UTC: the US market is open. */
const OPEN = Date.UTC(2027, 0, 4, 16);

const account = { address: me, signerHash: hash, recoveryHash: hash, method: "password" } as unknown as StoredAccount;
const terms = { to, amount: 1n, fee: 1n, feeTo: to, paymentId: hash, nonce: 0n, deadline: 1n } as const;
const key = signerFromSeed(new Uint8Array(32).fill(7));
const order: Order = { kind: "payment", payment: { token: CASH.usdc, ...terms } };

const caught = (p: Promise<unknown>) =>
  p.then(
    () => expect.unreachable("it should have failed"),
    (e: unknown) => e as PouchApiError,
  );

/** The ways an answer can go missing between the relayer and this device. */
const LOST: Record<string, () => Promise<Response>> = {
  "no connection": () => Promise.reject(new TypeError("Failed to fetch")),
  "too slow": () => Promise.reject(new DOMException("The operation timed out.", "TimeoutError")),
  "a proxy's error page": async () => new Response("<html>502</html>", { status: 502 }),
  "a page instead of an answer": async () => new Response("<html>hello</html>"),
  "an answer of the wrong shape": async () => Response.json({ ok: true }),
  "an answer cut short": async () => new Response('{"txHash":"0x07'),
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("Pouch's server", () => {
  for (const [name, answer] of Object.entries(LOST)) {
    it(`never says a payment failed when its answer is lost: ${name}`, async () => {
      const sends = vi.fn(answer);
      vi.stubGlobal("fetch", sends);
      const e = await caught(submitOrder(account, order, key));
      expect(e).toMatchObject({ code: "UNCONFIRMED" });
      expect(e.message).toBe("We couldn't confirm that this was sent. Check Activity before you retry.");
      expect(maybeSent(e)).toBe(true);
      expect(sends).toHaveBeenCalledTimes(1);
      // Only asking can't have moved anything, so it says to try again.
      const asked = await caught(call(RelayInfoSchema, "/v1/relay"));
      expect(asked).toMatchObject({ code: "OFFLINE" });
      expect(maybeSent(asked)).toBe(false);
    });
  }

  it("TC10.5 sends nothing while the device is offline, and says so", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    const sends = vi.fn();
    vi.stubGlobal("fetch", sends);
    const e = await caught(submitOrder(account, order, key));
    expect(e.message).toBe("You're offline. Nothing has been sent.");
    expect(maybeSent(e)).toBe(false);
    expect(sends).not.toHaveBeenCalled();
  });

  it("passes on a refusal in the server's own words, as a refusal", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json({ error: { code: "NETWORK", message: "No money has moved." } }, { status: 502 }),
    );
    const e = await caught(call(RelayResultSchema, "/v1/relay/recovery/finish", { account: me }));
    expect(e).toMatchObject({ code: "NETWORK", message: "No money has moved." });
    expect(maybeSent(e)).toBe(false);
  });

  it("gives every request a time limit, and a payment longer", async () => {
    const limit = vi.spyOn(AbortSignal, "timeout");
    const seen: unknown[] = [];
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
      seen.push(init.signal);
      return Response.json({ error: { code: "X", message: "x" } }, { status: 400 });
    });
    await caught(call(RelayInfoSchema, "/v1/relay"));
    await caught(call(RelayResultSchema, "/v1/relay/recovery/finish", { account: me }));
    expect(seen.every((s) => s instanceof AbortSignal)).toBe(true);
    const [read, pay] = limit.mock.calls.map(([ms]) => ms);
    expect(pay).toBeGreaterThan(read as number);
  });
});

describe("X Layer", () => {
  it("gives each try its own limit, so a node that hangs is an error and not an endless wait", async () => {
    vi.spyOn(AbortSignal, "timeout").mockImplementation(() => AbortSignal.abort(new DOMException("", "TimeoutError")));
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => init.signal?.throwIfAborted());
    await expect(patientFetch("https://node")).rejects.toThrow();
  });

  it("doesn't start over after X Layer's client has already tried several times", () => {
    expect(retry(0, new BaseError("down"))).toBe(false);
    expect(retry(0, new PouchApiError("OFFLINE", "", 0))).toBe(true);
    expect(retry(1, new PouchApiError("OFFLINE", "", 0))).toBe(false);
  });

  it("can't tell whether a payment was made while it is down, and says so instead of 'not paid'", async () => {
    vi.spyOn(client, "waitForTransactionReceipt").mockRejectedValue(new BaseError("down"));
    await expect(confirmPayment(me, hash, hash)).rejects.toThrow();
  });

  it("never reads a key change that was sent as 'nothing changed'", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ txHash: hash }));
    vi.spyOn(client, "waitForTransactionReceipt").mockRejectedValue(new BaseError("down"));
    const e = await caught(finishRecovery(me));
    expect(maybeSent(e)).toBe(true);
    expect(e.message).toContain("open this page again before you retry");
  });
});

describe("prices", () => {
  const WAD = 10n ** 18n;
  /** X Layer answers, with the pool and Chainlink both at $200. */
  const chain = (feed: { answer?: bigint; age?: bigint } = {}) => {
    vi.useFakeTimers({ now: OPEN, toFake: ["Date"] });
    const now = BigInt(OPEN / 1_000);
    const q96 = 2n ** 96n;
    // $200 with 18 and 6 decimals, from either side of the pool.
    const root = (n: bigint) => {
      let [a, b] = [n, (n + 1n) / 2n];
      while (b < a) [a, b] = [b, (b + n / b) / 2n];
      return a;
    };
    const first = BigInt(stock.token) < BigInt(CASH[stock.poolCash]);
    const sqrt = first ? root((200n * q96 * q96) / 10n ** 12n) : root((q96 * q96 * 10n ** 12n) / 200n);
    const round = [1n, feed.answer ?? 20_000_000_000n, 0n, now - (feed.age ?? 0n), 1n];
    vi.spyOn(client, "multicall").mockResolvedValue([WAD, [sqrt, 0, 0, 0, 0, 0, true], now, round] as never);
    vi.spyOn(client, "getCode").mockResolvedValue(undefined);
    vi.spyOn(client, "getBlock").mockResolvedValue({ timestamp: now } as never);
  };
  const server = (price: () => Response) =>
    vi.stubGlobal("localStorage", { getItem: () => null, length: 0 }) &&
    vi.stubGlobal("fetch", async (url: string) =>
      url.includes("/price/") ? price() : Response.json({ ok: true, feeTo: FEE_TO }),
    );
  const none = () => Response.json({ error: { code: "UNPRICED", message: "There's no price." } }, { status: 502 });
  const sale = () => prepareSale(me, stock.token, 10n * WAD, to, 5_000_000n);

  const issuer = () => Response.json({ shareE8: "20000000000" });

  it("sells when all three prices are there and agree", async () => {
    chain();
    server(issuer);
    expect(await sale()).toMatchObject({ kind: "sale", sale: { amount: 5_000_000n } });
  });

  it("sells nothing without the issuer's price", async () => {
    chain();
    server(none);
    expect(await caught(sale())).toMatchObject({ code: "UNPRICED" });
  });

  it("sells nothing when Chainlink has stopped writing, or writes a price that can't be true", async () => {
    server(issuer);
    chain({ age: 3n * 86_400n });
    expect(await caught(sale())).toMatchObject({ code: "UNPRICED" });
    chain({ answer: 0n });
    expect(await caught(sale())).toMatchObject({ code: "UNPRICED" });
    chain({ answer: 30_000_000_000n });
    expect(await caught(sale())).toMatchObject({ code: "PRICE_GAP_TOO_WIDE" });
  });

  it("sells nothing when X Layer can't give the pool's price", async () => {
    chain();
    server(issuer);
    vi.spyOn(client, "multicall").mockRejectedValue(new BaseError("down"));
    expect(await caught(sale())).toBeInstanceOf(BaseError);
  });

  it("sells for a dollar or more, and pays a cent or more", async () => {
    chain();
    server(issuer);
    const sell = (amount: bigint) => prepareSale(me, stock.token, 10n * WAD, to, amount);
    expect(await sell(1_000_000n)).toMatchObject({ kind: "sale" });
    expect(await caught(sell(999_999n))).toMatchObject({ code: "AMOUNT_TOO_SMALL" });
    expect(await preparePayment(me, CASH.usdc, to, 10_000n)).toMatchObject({ kind: "payment" });
    expect(await caught(preparePayment(me, CASH.usdc, to, 9_999n))).toMatchObject({ code: "AMOUNT_TOO_SMALL" });
  });

  it("raises nothing from a stock without a price, and still pays from cash", async () => {
    chain();
    server(none);
    const cash = { token: CASH.usdc, kind: "cash", ticker: "USDC", raw: 2_000_000n, multiplierWad: WAD } as const;
    const held = { token: stock.token, kind: "stock", ticker: stock.ticker, stock: stock.token } as const;
    const assets = [
      { ...cash, valueUsdcRaw: cash.raw },
      { ...held, raw: 10n * WAD, multiplierWad: WAD, valueUsdcRaw: 2_000_000_000n },
    ];
    const pay = (amount: bigint) => prepareFromSeveral(me, assets, CASH.usdc, to, amount);
    expect(await pay(1_000_000n)).toMatchObject({ kind: "payment" });
    expect(await caught(pay(5_000_000n))).toBeInstanceOf(PouchApiError);
  });

  it("prepares a cash payment while prices are missing, but nothing while X Layer is down", async () => {
    chain();
    server(none);
    const pay = () => preparePayment(me, CASH.usdc, to, 1_000_000n);
    expect(await pay()).toMatchObject({ kind: "payment" });
    vi.spyOn(client, "getBlock").mockRejectedValue(new BaseError("down"));
    expect(await caught(pay())).toBeInstanceOf(BaseError);
  });
});
