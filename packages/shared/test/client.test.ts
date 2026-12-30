import { describe, expect, it } from "vitest";
import { PouchApi, PouchApiError, toWire } from "../src/client.js";

const USDC = "0x4ae46a509F6b1D9056937BA4500cb143933D2dc8";
const AAPL = "0x943bf64d566c32a2bcd41ac92fb63c111cc9de8f";

function api(handler: (url: string, init: RequestInit) => { status?: number; body: unknown }) {
  const calls: { url: string; init: RequestInit }[] = [];
  const client = new PouchApi({
    baseUrl: "https://api.usepouch.xyz/",
    fetch: (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      const r = handler(url, init);
      return new Response(JSON.stringify(r.body), { status: r.status ?? 200 });
    }) as typeof fetch,
  });
  return { client, calls };
}

const holdings = {
  address: "0x00000000000000000000000000000000000000aa",
  cash: { token: USDC, usdcRaw: "125000000" },
  stocks: [
    {
      token: AAPL,
      ticker: "AAPLx",
      rawAmount: "250000000",
      sharesAmount: "250000000",
      valueUsdcRaw: "625000000",
      state: "LIVE",
      tier: 1,
    },
  ],
  otherAssets: [{ symbol: "OKB", token: null, rawAmount: "1000000000000000", decimals: 18 }],
  spendableNowUsdcRaw: "740000000",
};

describe("8.3.4 typed API client", () => {
  it("turns amounts into bigint and addresses to lowercase", async () => {
    const { client, calls } = api(() => ({ body: holdings }));
    const h = await client.holdings("0x00000000000000000000000000000000000000aa");
    expect(calls[0]?.url).toBe("https://api.usepouch.xyz/v1/holdings/0x00000000000000000000000000000000000000aa");
    expect(calls[0]?.init.credentials).toBe("include");
    expect(h.cash).toEqual({ token: USDC.toLowerCase(), usdcRaw: 125_000_000n });
    expect(h.stocks[0]?.rawAmount).toBe(250_000_000n);
    expect(h.stocks[0]?.valueUsdcRaw).toBe(625_000_000n);
    expect(h.otherAssets[0]?.rawAmount).toBe(1_000_000_000_000_000n);
    expect(h.spendableNowUsdcRaw).toBe(740_000_000n);
  });

  it("refuses a float, a JSON number or a negative in an amount field (R1)", async () => {
    for (const bad of ["1.5", "-1", "1e6", 125000000, ""]) {
      const { client } = api(() => ({ body: { ...holdings, cash: { token: USDC, usdcRaw: bad } } }));
      await expect(client.holdings("0x00000000000000000000000000000000000000aa")).rejects.toMatchObject({
        code: "BAD_RESPONSE",
      });
    }
  });

  it("throws the API's error envelope", async () => {
    const { client } = api(() => ({
      status: 429,
      body: { error: { code: "RATE_LIMITED", message: "Too many requests.", details: { retryAfter: 30 } } },
    }));
    const err = await client.stocks().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PouchApiError);
    expect(err).toMatchObject({ code: "RATE_LIMITED", status: 429, details: { retryAfter: 30 } });
  });

  it("sends bigints as decimal strings and reports idempotently", async () => {
    const paymentId = `0x${"11".repeat(32)}` as const;
    const txHash = `0x${"22".repeat(32)}` as const;
    const { client, calls } = api(() => ({ status: 202, body: { status: "submitted" } }));
    expect(toWire({ a: 10n ** 30n })).toBe('{"a":"1000000000000000000000000000000"}');
    expect(await client.report(paymentId, txHash)).toEqual({ status: "submitted" });
    expect(JSON.parse(calls[0]?.init.body as string)).toEqual({ paymentId, txHash });
    expect(new Headers(calls[0]?.init.headers).get("idempotency-key")).toBe(`report:${paymentId}:${txHash}`);
  });

  it("parses a pay quote, including the stock-instead form", async () => {
    const option = {
      quoteId: "q1",
      paymentId: `0x${"ab".repeat(32)}`,
      calls: [{ to: USDC, data: "0x095ea7b3", value: "0" }],
      preview: {
        action: "pay",
        deliver: { kind: "cash", token: USDC, amount: "200000000" },
        legs: [{ token: AAPL, maxIn: "80500000", usdcOut: "201000000" }],
        fee: { token: USDC, amount: "1000000" },
        marketState: "LIVE",
        gapBps: 12,
        guard: { bandBps: 150, allowClosed: false, twapBandBps: 0, rateBandBps: 200, deadline: "1765400030" },
      },
      deadline: 1765400030,
      usdc: USDC,
    };
    const { client, calls } = api((_u, init) =>
      JSON.parse(init.body as string).acceptedGapBps
        ? { body: { blocked: { code: "PRICE_GAP_TOO_WIDE" }, stockInstead: option } }
        : { body: { ...option, needsWarning: false } },
    );
    const q = await client.quotePay({ action: "pay", recipient: USDC, amountUsdcRaw: 200_000_000n });
    expect(JSON.parse(calls[0]?.init.body as string).amountUsdcRaw).toBe("200000000");
    expect("needsWarning" in q && q.preview.legs[0]?.maxIn).toBe(80_500_000n);
    expect("needsWarning" in q && q.preview.guard?.deadline).toBe(1_765_400_030n);
    const blocked = await client.quotePay({ action: "pay", recipient: USDC, acceptedGapBps: 900 });
    expect("blocked" in blocked && blocked.stockInstead.calls[0]?.value).toBe(0n);
  });
});
