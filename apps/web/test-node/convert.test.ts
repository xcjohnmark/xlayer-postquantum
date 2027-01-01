import {
  type Address,
  CASH,
  type Conversion,
  DOLLAR_POOLS,
  feeDue,
  pouchFee,
  STEP,
  STOCKS,
  type Step,
  stepAllowed,
  stepsFair,
  WAD,
} from "@app/shared";
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { searchStocks } from "../src/components/BuyScreen";
import { keeps, reviewRows } from "../src/components/OrderReview";
import { startWith } from "../src/components/SendScreen";
import type { Asset } from "../src/lib/chain";
import { inOrder, planPayment, planSwap, type Quote, reach } from "../src/lib/convert";
import { displayTicker } from "../src/lib/display";
import { maxFromAll } from "../src/lib/paying";
import { waitsToTrade } from "../src/lib/relay";

const E20 = 10n ** 20n;
const me: Address = "0x00000000000000000000000000000000000000aa";
const shop: Address = "0x0000000000000000000000000000000000540b01";
const rest = { feeTo: shop, paymentId: `0x${"07".repeat(32)}`, nonce: 0n, deadline: 1n } as const;
const stock = (t: string) => STOCKS.find((s) => s.ticker === t) as (typeof STOCKS)[number];

/** Each stock's price, its rate, and a pool up to 0.8% away from the issuer. */
const quoteArb = fc
  .record({
    shareE8: fc.bigInt(500_000_000n, 90_000_000_000n),
    multiplierWad: fc.bigInt(WAD, (WAD * 11n) / 10n),
    off: fc.bigInt(-80n, 80n),
  })
  .map(({ shareE8, multiplierWad, off }): Quote => {
    const fair = (shareE8 * multiplierWad) / WAD;
    return { shareE8, multiplierWad, poolE8: (fair * (10_000n + off)) / 10_000n };
  });
const quotesArb = fc
  .tuple(...STOCKS.map(() => quoteArb))
  .map((q) => new Map(STOCKS.map((s, i) => [s.token, q[i] as Quote])));

type Quotes = Map<Address, Quote>;
const asset = (token: Address, raw: bigint, quotes: Quotes): Asset => {
  const s = STOCKS.find((x) => x.token === token || x.xStock === token);
  if (!s) return { token, kind: "cash", ticker: "$", raw, multiplierWad: WAD, valueUsdcRaw: raw };
  const q = quotes.get(s.token) as Quote;
  const wrapped = token === s.token;
  const wrappedRaw = wrapped ? raw : (raw * WAD) / q.multiplierWad;
  const valueUsdcRaw = (wrappedRaw * (q.poolE8 as bigint)) / E20;
  const multiplierWad = wrapped ? q.multiplierWad : WAD;
  return { token, kind: "stock", ticker: s.ticker, stock: s.token, raw, multiplierWad, valueUsdcRaw };
};

/** The contract's own rules (QuantumAccount.convertAndPay), with honest pools that charge their fee. */
function execute(held: Map<Address, bigint>, c: Conversion, quotes: Quotes) {
  const bal = new Map(held);
  const get = (t: Address) => bal.get(t) ?? 0n;
  const start = c.steps.map((s) => get(s.tokenIn));
  const keep = c.to === me ? get(c.token) : 0n;
  const raised = (t: Address, had: bigint) => get(t) - had - (t === c.feeToken ? c.fee : 0n);
  /** What `raw` of one token gives in the other: through a wrapper, a dollar pool (0.01%) or a stock pool (0.05%). */
  const rate = (s: Step): [bigint, bigint] => {
    const w = STOCKS.find((x) => x.token === s.tokenOut && x.xStock === s.tokenIn);
    if (w) return [WAD, (quotes.get(w.token) as Quote).multiplierWad];
    if (DOLLAR_POOLS.some((p) => p.pool === s.pool)) return [9_999n, 10_000n];
    const sold = quotes.get(s.tokenIn);
    if (sold) return [(sold.poolE8 as bigint) * 9_995n, E20 * 10_000n];
    return [E20 * 9_995n, ((quotes.get(s.tokenOut) as Quote).poolE8 as bigint) * 10_000n];
  };
  c.steps.forEach((s, i) => {
    const amountIn = s.amountIn === 0n ? raised(s.tokenIn, start[i] as bigint) : s.amountIn;
    if (amountIn <= 0n || s.amountOut <= 0n) throw new Error("InvalidAmount");
    const [n, d] = rate(s);
    const buy = s.action === STEP.buy;
    const spent = buy ? (s.amountOut * d + n - 1n) / n : amountIn;
    const got = buy ? s.amountOut : (amountIn * n) / d;
    if (spent > amountIn) throw new Error(`TooMuchStock at step ${i}`);
    if (got < s.amountOut) throw new Error(`TooLittleCash at step ${i}`);
    if (spent > get(s.tokenIn)) throw new Error(`balance at step ${i}`);
    bal.set(s.tokenIn, get(s.tokenIn) - spent);
    bal.set(s.tokenOut, get(s.tokenOut) + got);
  });
  if (c.to === me) {
    if (raised(c.token, keep) < c.amount) throw new Error("TooLittleCash at the end");
  } else bal.set(c.token, get(c.token) - c.amount);
  bal.set(c.feeToken, get(c.feeToken) - c.fee);
  for (const [t, v] of bal) if (v < 0n) throw new Error(`overdrawn ${t}`);
  return bal;
}
/** What the relayer insists on. */
const accepted = (c: Conversion, quotes: Quotes) =>
  c.steps.every(stepAllowed) && c.fee >= (feeDue(c, me) ?? 10n ** 30n) && stepsFair(c, quotes as never);

const everything = [...Object.values<Address>(CASH), ...STOCKS.flatMap((s) => [s.token, s.xStock])];

describe("paying from several holdings", () => {
  it("property: the exact amount arrives, no holding gives more than was signed, and the relayer agrees", () => {
    let several = 0;
    fc.assert(
      fc.property(
        quotesArb,
        fc.uniqueArray(fc.nat(everything.length - 1), { minLength: 1, maxLength: 7 }),
        fc.array(fc.bigInt(5_000_000n, 3_000_000_000n), { minLength: 7, maxLength: 7 }),
        fc.bigInt(1n, 100n),
        (quotes, picks, dollars, share) => {
          const holdings = picks.map((p, i) => {
            const token = everything[p] as Address;
            const usd = dollars[i] as bigint;
            const s = STOCKS.find((x) => x.token === token || x.xStock === token);
            return asset(token, s ? (usd * E20) / ((quotes.get(s.token) as Quote).poolE8 as bigint) : usd, quotes);
          });
          // At the very top a pool priced above the issuer can fall a hair short, so stay 1% below it.
          const amount = (maxFromAll(holdings) * share * 99n) / 10_000n;
          if (amount === 0n) return;
          const fee = pouchFee(amount);
          const { steps, given } = planPayment({
            sources: inOrder(holdings),
            cash: CASH.usdc,
            total: amount + fee,
            quotes,
          });
          const c = { steps, token: CASH.usdc, to: shop, amount, feeToken: CASH.usdc, fee, ...rest };
          const held = new Map(holdings.map((h) => [h.token, h.raw]));
          const after = execute(held, c, quotes);
          for (const h of holdings) {
            const most = given.find((g) => g.token === h.token)?.most ?? 0n;
            expect(h.raw - (after.get(h.token) ?? 0n)).toBeLessThanOrEqual(most);
            expect(most).toBeLessThanOrEqual(h.raw);
          }
          if (steps.length) expect(accepted(c, quotes)).toBe(true);
          if (given.length > 2) several++;
        },
      ),
      { numRuns: 1_500 },
    );
    expect(several).toBeGreaterThan(100);
  });

  const quotes: Quotes = new Map(
    STOCKS.map((s) => [s.token, { shareE8: 250_00000000n, multiplierWad: WAD, poolE8: 250_00000000n }]),
  );
  it("uses cash first and sells only what is missing, and shows every source before signing", () => {
    const [apple, spy] = [stock("AAPLx"), stock("SPYx")];
    const holdings = [
      asset(spy.token, WAD, quotes),
      asset(apple.xStock, 2n * WAD, quotes),
      asset(CASH.usdc, 50_000_000n, quotes),
    ];
    const plan = planPayment({ sources: inOrder(holdings), cash: CASH.usdc, total: 100_500_000n, quotes });
    expect(plan.given.map((g) => g.token)).toEqual([CASH.usdc, apple.xStock]);
    const conversion = {
      steps: plan.steps,
      token: CASH.usdc,
      to: shop,
      amount: 100_000_000n,
      feeToken: CASH.usdc,
      fee: 500_000n,
      ...rest,
    };
    const rows = reviewRows({ kind: "conversion", conversion, given: plan.given }, me, holdings);
    const text = rows.map((r) => `${r.label}: ${typeof r.value === "string" ? r.value : "…"}`);
    expect(text).toContain("They get: $100.00 USDC");
    expect(text).toContain("From USDC: $50.00");
    expect(text.at(-1)).toMatch(/^From AAPL: About 0\.202, never more than 0\.204/);
  });

  it("leaves out a stock whose two prices disagree, and says so when the rest isn't enough", () => {
    const apple = stock("AAPLx");
    const bad = new Map(quotes).set(apple.token, { ...(quotes.get(apple.token) as Quote), poolE8: 200_00000000n });
    const sources = [asset(CASH.usdc, 5_000_000n, bad), asset(apple.token, WAD, bad)];
    const run = (total: bigint) => planPayment({ sources, cash: CASH.usdc, total, quotes: bad });
    expect(run(5_000_000n).steps).toEqual([]);
    expect(() => run(5_000_001n)).toThrow("trading too far");
    expect(reach(asset(CASH.usdt0, 100n, bad), CASH.usdg)).toBe(0n);
  });
});

describe("swapping", () => {
  it("property: the signed least arrives, nothing is left in the middle, and the relayer agrees", () => {
    fc.assert(
      fc.property(
        quotesArb,
        fc.uniqueArray(fc.nat(STOCKS.length - 1), { minLength: 2, maxLength: 2 }),
        fc.boolean(),
        fc.bigInt(1_000_000n, 5_000_000_000n),
        (quotes, [i, j], isPlain, usd) => {
          const [a, b] = [STOCKS[i as number], STOCKS[j as number]] as [
            (typeof STOCKS)[number],
            (typeof STOCKS)[number],
          ];
          const from = isPlain ? a.xStock : a.token;
          const raw = (usd * E20) / ((quotes.get(a.token) as Quote).poolE8 as bigint);
          const p = planSwap({ from: { token: from, stock: a.token }, raw, to: b.token, quotes });
          const c = {
            steps: p.steps,
            token: b.token,
            to: me,
            amount: p.least,
            feeToken: p.feeToken,
            fee: p.fee,
            ...rest,
          };
          const after = execute(new Map([[from, raw]]), c, quotes);
          expect(after.get(from)).toBe(0n);
          expect(after.get(b.token)).toBeGreaterThanOrEqual(p.least);
          for (const cash of Object.values<Address>(CASH)) expect(after.get(cash) ?? 0n).toBe(0n);
          expect(p.least * 1_000n).toBeGreaterThanOrEqual(p.about * 989n);
          expect(accepted(c, quotes)).toBe(true);
        },
      ),
      { numRuns: 1_500 },
    );
  });
});

describe("buying", () => {
  it("property: exactly the dollars chosen are spent, the signed least arrives, and the relayer agrees", () => {
    const hops = new Set<number>();
    fc.assert(
      fc.property(
        quotesArb,
        fc.constantFrom(...Object.values<Address>(CASH)),
        fc.constantFrom(...STOCKS),
        fc.bigInt(1_000_000n, 5_000_000_000n),
        fc.bigInt(0n, 900_000_000n),
        (quotes, from, s, raw, others) => {
          const p = planSwap({ from: { token: from }, raw, to: s.token, quotes });
          hops.add(p.steps.length);
          const { steps, least, feeToken, fee } = p;
          const c = { steps, token: s.token, to: me, amount: least, feeToken, fee, ...rest };
          // Every kind of cash is held besides, and none of it may be touched.
          const held = new Map(Object.values<Address>(CASH).map((t) => [t, others + (t === from ? raw : 0n)]));
          const after = execute(held, c, quotes);
          for (const cash of Object.values<Address>(CASH)) expect(after.get(cash)).toBe(others);
          expect(after.get(s.token)).toBeGreaterThanOrEqual(least);
          expect(p.about).toBeGreaterThanOrEqual(least);
          expect(least * 1_000n).toBeGreaterThanOrEqual(p.about * 980n);
          expect(accepted(c, quotes)).toBe(true);
        },
      ),
      { numRuns: 1_500 },
    );
    expect([...hops].sort()).toEqual([1, 2, 3]);
  });

  const fair = { shareE8: 250_00000000n, multiplierWad: WAD, poolE8: 250_00000000n };
  const apple = stock("AAPLx");
  const buy = (raw: bigint, q: Quote = fair) =>
    planSwap({ from: { token: CASH.usdc }, raw, to: apple.token, quotes: new Map([[apple.token, q]]) });

  it("shows what is spent, the least that arrives, the fee and the cash left, from what gets signed", () => {
    const p = buy(100_000_000n);
    const { steps, least: amount, feeToken, fee, given, about, costBps } = p;
    const conversion = { steps, token: apple.token, to: me, amount, feeToken, fee, ...rest };
    const assets = [asset(CASH.usdc, 150_000_000n, new Map()), asset(CASH.usdg, 7_000_000n, new Map())];
    const order = { kind: "conversion", conversion, given: [given], swap: { about, costBps } } as const;
    const row = (label: string) => reviewRows(order, me, assets).find((r) => r.label === label)?.value;
    expect(row("You spend")).toBe("$100.00 USDC");
    expect(row("You get about")).toMatch(/^0\.39\d+ AAPL/);
    expect(keeps(order, assets)).toEqual({ label: "Cash after", value: "$57.00" });
    expect(row("Above market price")).toContain("fee included");
    expect(row("Pouch fee (0.5%)")).toMatch(/AAPL/);
  });

  it("refuses less than a dollar, a stock with no price, and a pool well above the issuer", () => {
    expect(() => buy(999_999n)).toThrow("$1.00");
    expect(() => buy(5_000_000n, { ...fair, poolE8: null })).toThrow("no price");
    expect(() => buy(5_000_000n, { ...fair, poolE8: 254_00000000n })).toThrow("costs too much");
    expect(() => buy(5_000_000n, { ...fair, poolE8: 200_00000000n })).toThrow("too far");
  });

  it("finds stocks by name or ticker", () => {
    expect(searchStocks(" app ").map((s) => s.ticker)).toEqual(["AAPLx"]);
    expect(searchStocks("tsla")).toHaveLength(1);
    expect(searchStocks("")).toHaveLength(STOCKS.length);
  });

  it("trades nothing on a weekend or a holiday, and stocks without a feed only while the market is open (T1)", () => {
    const waiting = (at: string) =>
      STOCKS.filter((s) => waitsToTrade(s, Date.parse(at))).map((s) => displayTicker(s.ticker));
    const all = STOCKS.map((s) => displayTicker(s.ticker));
    expect(waiting("2027-01-04T15:00:00Z")).toEqual([]); // Monday 10:00 ET
    expect(waiting("2027-01-05T03:00:00Z")).toEqual(["META", "MSFT"]); // Monday 22:00 ET
    expect(waiting("2027-01-04T00:59:00Z")).toEqual(all); // Sunday 19:59 ET
    expect(waiting("2027-01-04T01:00:00Z")).toEqual(["META", "MSFT"]); // Sunday 20:00 ET
    expect(waiting("2027-01-02T01:00:00Z")).toEqual(all); // Friday 20:00 ET
    expect(waiting("2027-01-01T15:00:00Z")).toEqual(all); // New Year's Day
  });

  it("Pay and Sell start on something that can be spent now, and Send on whatever comes first", () => {
    const [aapl, usdc] = [
      { token: stock("AAPLx").token, stock: stock("AAPLx").token, kind: "stock" },
      { token: CASH.usdc, kind: "cash" },
    ] as unknown as [Asset, Asset];
    const pick = (at: string, path: "/pay" | "/send", held: Asset[]) => {
      vi.setSystemTime(Date.parse(at));
      return startWith(path, held);
    };
    vi.useFakeTimers();
    try {
      const [monday, saturday] = ["2027-01-04T15:00:00Z", "2027-01-02T15:00:00Z"];
      expect(pick(monday, "/pay", [aapl, usdc])).toBe(aapl);
      expect(pick(saturday, "/pay", [aapl, usdc])).toBe(usdc);
      expect(pick(saturday, "/send", [aapl, usdc])).toBe(aapl);
      // Nothing can be sold: it still opens, and says why.
      expect(pick(saturday, "/pay", [aapl])).toBe(aapl);
    } finally {
      vi.useRealTimers();
    }
  });
});
