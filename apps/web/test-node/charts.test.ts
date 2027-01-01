import { type ActivityItem, type Address, CASH, LISTED_TOKENS, STOCKS, valueUsdcRaw, WAD } from "@app/shared";
import { describe, expect, it } from "vitest";
import { heights, resample } from "../src/components/Chart";
import { HOME_RANGES, marketShut, STOCK_RANGES, shutSpans, sinceWhen, whenWas } from "../src/lib/chartWords";
import { blocksFor } from "../src/lib/history";
import { spendableOf } from "../src/lib/paying";
import {
  assetsThen,
  heldStill,
  heldThen,
  type Moment,
  marksOn,
  percentText,
  shareMove,
  sharePrices,
  steady,
  worthOver,
} from "../src/lib/worth";

const AAPL = STOCKS.find((s) => s.ticker === "AAPLx") as (typeof STOCKS)[number];
const NVDA = STOCKS.find((s) => s.ticker === "NVDAx") as (typeof STOCKS)[number];
const E8 = 100_000_000n;
const USD = 1_000_000n;

/** One moment: prices in dollars by stock, and raw balances by token. */
function moment(
  i: number,
  prices: Partial<Record<Address, bigint | null>>,
  held: Partial<Record<Address, bigint>>,
  rateWad: bigint = WAD,
): Moment {
  return {
    block: BigInt(i),
    time: 1_000_000 + i * 900,
    priceE8: STOCKS.map((s) => {
      const p = prices[s.token];
      return p === undefined ? 100n * E8 : p === null ? null : p;
    }),
    rateWad: STOCKS.map(() => rateWad),
    held: LISTED_TOKENS.map((t) => held[t] ?? 0n),
  };
}
const at = (dollars: bigint) => ({ [AAPL.token]: dollars * E8 });
const last = <T>(list: readonly T[]) => list.at(-1) as T;

describe("what the market did to someone's money (product.md §5.8, TC14)", () => {
  it("TC14.2 receiving $500 is no gain, and TC14.3 paying $500 is no loss", () => {
    for (const [before, after] of [
      [100n, 600n],
      [600n, 100n],
    ] as const) {
      const w = worthOver([
        moment(0, at(300n), { [AAPL.token]: WAD, [CASH.usdc]: before * USD }),
        moment(1, at(300n), { [AAPL.token]: WAD, [CASH.usdc]: after * USD }),
        moment(2, at(300n), { [AAPL.token]: WAD, [CASH.usdc]: after * USD }),
      ]);
      expect(w.moved).toEqual([0n, 0n, 0n]);
      expect(last(w.growthWad)).toBe(WAD);
    }
  });

  it("TC14.4 a swap at the market price is no gain", () => {
    const prices = { [AAPL.token]: 300n * E8, [NVDA.token]: 150n * E8 };
    const w = worthOver([
      moment(0, prices, { [AAPL.token]: WAD }),
      moment(1, prices, { [NVDA.token]: 2n * WAD }),
      moment(2, prices, { [NVDA.token]: 2n * WAD }),
    ]);
    expect(w.moved).toEqual([0n, 0n, 0n]);
  });

  it("TC14.6 a deposit just before a rise doesn't inflate the percent", () => {
    // $10 of stock, then $10,000 arrives, then the price rises by a tenth.
    const w = worthOver([
      moment(0, at(100n), { [AAPL.token]: WAD / 10n }),
      moment(1, at(100n), { [AAPL.token]: 100n * WAD }),
      moment(2, at(110n), { [AAPL.token]: 100n * WAD }),
    ]);
    expect(last(w.moved)).toBe(1_000n * USD);
    expect(percentText(last(w.growthWad) as bigint)).toBe("10.00%");
  });

  it("says no percent when dollars and percent would point different ways, or under a dollar was held", () => {
    // Up 50% on $100, then $10,000 arrives and falls by 10%: dollars are down, the market's return is up.
    const w = worthOver([
      moment(0, at(100n), { [AAPL.token]: WAD }),
      moment(1, at(150n), { [AAPL.token]: WAD }),
      moment(2, at(150n), { [AAPL.token]: 70n * WAD }),
      moment(3, at(135n), { [AAPL.token]: 70n * WAD }),
    ]);
    expect(last(w.moved)).toBeLessThan(0n);
    expect(last(w.growthWad)).toBeNull();
    const dust = worthOver([
      moment(0, at(100n), { [AAPL.token]: WAD / 1000n }),
      moment(1, at(200n), { [AAPL.token]: WAD / 1000n }),
    ]);
    expect(last(dust.growthWad)).toBeNull();
  });

  it("TC14.7 one stray trade makes no spike, and a real move stays", () => {
    const p = (...d: (bigint | null)[]) => d;
    expect(steady(p(300n, 300n, 900n, 300n, 300n))).toEqual([300n, 300n, 300n, 300n, 300n]);
    expect(steady(p(300n, 300n, 330n, 330n, 330n))).toEqual([300n, 300n, 330n, 330n, 330n]);
    expect(steady(p(null, 300n, 310n))).toEqual([null, 300n, 310n]);
  });

  it("TC14.8 a stock younger than the range starts when its pool did, and moves nothing before", () => {
    const held = { [AAPL.token]: WAD };
    const ms = [
      moment(0, { [AAPL.token]: null }, held),
      moment(1, { [AAPL.token]: null }, held),
      moment(2, at(300n), held),
      moment(3, at(303n), held),
    ];
    expect(sharePrices(ms, AAPL.token).map((x) => x.m.block)).toEqual([2n, 3n]);
    expect(worthOver(ms).moved).toEqual([0n, 0n, 0n, 3n * USD]);
  });

  it("counts a dividend once: a plain balance that grows while its share price falls is no gain", () => {
    // The issuer raises the rate by 1%: a plain balance grows, and the wrapped price stays.
    const before = moment(0, at(300n), { [AAPL.xStock]: 100n * WAD });
    const after = moment(1, at(300n), { [AAPL.xStock]: 101n * WAD }, (WAD * 101n) / 100n);
    expect(worthOver([before, after]).moved).toEqual([0n, 0n]);
    expect(heldThen(before, AAPL.token).usdcRaw).toBe(heldThen(after, AAPL.token).usdcRaw);
  });

  it("TC14.5 the end of the line is the balance shown above it, by Pay's own rules", () => {
    const m = moment(0, at(340n), { [AAPL.token]: 10n * WAD, [CASH.usdc]: 640n * USD });
    // What HomeScreen adds up from the balances it reads now.
    const now = [
      { token: CASH.usdc, kind: "cash" as const, stock: undefined, raw: 640n * USD, valueUsdcRaw: 640n * USD },
      {
        token: AAPL.token,
        kind: "stock" as const,
        stock: AAPL.token,
        raw: 10n * WAD,
        valueUsdcRaw: valueUsdcRaw(10n * WAD, 340n * E8),
      },
    ];
    expect(spendableOf(assetsThen(m))).toBe(spendableOf(now));
    expect(spendableOf(now)).toBeGreaterThan(3_900n * USD);
  });

  it("one stock's own line leaves cash and other stocks out", () => {
    const held = { [AAPL.token]: WAD, [NVDA.token]: WAD, [CASH.usdc]: 1_000n * USD };
    const ms = [
      moment(0, { [AAPL.token]: 100n * E8, [NVDA.token]: 100n * E8 }, held),
      moment(1, { [AAPL.token]: 110n * E8, [NVDA.token]: 50n * E8 }, held),
    ];
    const w = worthOver(ms, AAPL.token);
    expect(last(w.moved)).toBe(10n * USD);
    expect(percentText(last(w.growthWad) as bigint)).toBe("10.00%");
    expect(heldStill(ms)).toBe(true);
    expect(shareMove(ms[0] as Moment, ms[1] as Moment, NVDA.token)).toEqual({ e8: 50n * E8, growthWad: WAD / 2n });
  });

  it("says a percent to two places, rounded, with no sign", () => {
    expect(percentText(WAD + WAD / 80n)).toBe("1.25%");
    expect(percentText(WAD - WAD / 80n)).toBe("1.25%");
    expect(percentText(WAD + 49n * 10n ** 12n)).toBe("0.00%");
    expect(percentText(WAD + 50n * 10n ** 12n)).toBe("0.01%");
    expect(percentText(3n * WAD)).toBe("200.00%");
  });
});

describe("marks on the line", () => {
  const moments = [0, 100, 200, 300].map((time) => ({ time }));
  const item = (time: number, kind: ActivityItem["kind"]) => ({ time, kind }) as ActivityItem;

  it("sit at the nearest moment, several together, and never for housekeeping or outside the range", () => {
    const marks = marksOn(moments, [
      item(149, "paid"),
      item(151, "received"),
      item(160, "paid"),
      item(301, "paid"),
      item(120, "rewrapped"),
      item(120, "keys-changed"),
    ]);
    expect(marks.map((m) => [m.i, m.items.length])).toEqual([
      [1, 1],
      [2, 2],
    ]);
    expect(marksOn([], [item(1, "paid")])).toEqual([]);
  });
});

describe("when the market was shut (TC14.1)", () => {
  const SAT = Date.UTC(2026, 11, 12, 17) / 1000;
  const MON = Date.UTC(2026, 11, 14, 16) / 1000; // 11 am in New York
  const MON_NIGHT = Date.UTC(2026, 11, 15, 3) / 1000;

  it("knows a weekend, a night and a holiday from a trading day", () => {
    expect(marketShut(MON)).toBe(false);
    expect(marketShut(SAT)).toBe(true);
    expect(marketShut(MON_NIGHT)).toBe(true);
    expect(marketShut(Date.UTC(2026, 11, 25, 16) / 1000)).toBe(true);
  });

  it("marks whole weekends on a week, nights only on a day, and nothing on longer ranges", () => {
    const week = Array.from({ length: 8 * 24 }, (_, i) => Date.UTC(2026, 11, 9, 17) / 1000 + i * 3_600);
    const spans = shutSpans("1W", week);
    const covers = (t: number) => spans.some(([a, b]) => (week[a] as number) <= t && t < (week[b] as number));
    expect(covers(SAT)).toBe(true);
    expect(covers(MON)).toBe(false);
    const day = Array.from({ length: 25 }, (_, i) => MON + i * 3_600);
    expect(shutSpans("1D", day).length).toBe(1);
    expect(shutSpans("1M", week)).toEqual([]);
    expect(shutSpans("All", week)).toEqual([]);
  });

  it("says a moment the way each range needs it", () => {
    const now = new Date(2026, 11, 14, 15, 0).getTime() / 1000;
    expect(whenWas("1D", now - 3_600, now)).toBe("Today, 2:00 PM");
    expect(whenWas("1D", now - 20 * 3_600, now)).toBe("Yesterday, 7:00 PM");
    expect(whenWas("1W", now - 48 * 3_600, now)).toBe("Sat, 3:00 PM");
    expect(whenWas("1M", now - 120 * 3_600, now)).toBe("Dec 9");
    expect(sinceWhen("1D", now - 24 * 3_600, now)).toBe("since yesterday, 3:00 PM");
    expect(sinceWhen("4D", now - 96 * 3_600, now)).toBe("since Thursday");
    expect(sinceWhen("1M", now - 720 * 3_600, now)).toBe("since Nov 14");
  });
});

describe("which blocks a chart asks for", () => {
  const HEAD = 50_000_123n;

  it("covers the range in 97 steps and ends on the newest", () => {
    for (const range of HOME_RANGES) {
      const b = blocksFor(range, HEAD);
      expect(b.length).toBe(97);
      expect(last(b)).toBe(HEAD);
      expect(b.every((x, i) => i === 0 || x > (b[i - 1] as bigint))).toBe(true);
    }
  });

  it("TC14.9 a minute later asks for the newest block and at most one more", () => {
    for (const range of STOCK_RANGES) {
      const had = new Set(blocksFor(range, HEAD, 40_000_000n));
      const fresh = blocksFor(range, HEAD + 60n, 40_000_000n).filter((b) => !had.has(b));
      expect(fresh.length).toBeLessThanOrEqual(2);
    }
  });

  it("never asks about a time before the pools, or before the chain", () => {
    expect(blocksFor("All", HEAD, 49_000_000n).every((b) => b >= 49_000_000n)).toBe(true);
    expect(blocksFor("1M", 1_000n).every((b) => b > 0n)).toBe(true);
    expect(last(blocksFor("1D", 5n))).toBe(5n);
  });
});

describe("where the line is drawn", () => {
  it("makes a quiet day look quiet, and a flat one sit in the middle", () => {
    expect(heights([100n, 100n], 120, 10)).toEqual([60, 60]);
    // A move of a tenth of a percent uses a tenth of the height, not all of it.
    const [a = 0, b = 0] = heights([100_000n, 100_100n], 120, 10);
    expect(a - b).toBeCloseTo(10, 0);
    expect(heights([100n, 200n], 120, 10)).toEqual([110, 10]);
    expect(heights([0n, 0n], 120, 10)).toEqual([60, 60]);
  });

  it("bends a short line into a long one without moving its ends", () => {
    const long = resample([0, 10, 0], 9);
    expect(long).toHaveLength(9);
    expect([long[0], long[4], long[8]]).toEqual([0, 10, 0]);
    expect(resample([5], 3)).toEqual([5, 5, 5]);
  });
});
