/**
 * Sample money for the website's phones. Round made-up prices, called examples on the page; the sums are the app's own
 * (packages/shared and lib/sale, R1–R8), so what a visitor sees is what the app would do.
 */

import {
  type ActivityItem,
  type Address,
  CASH,
  formatShares,
  LISTED_TOKENS,
  pouchFee,
  rawNeededForUsdc,
  STOCKS,
  valueUsdcRaw,
  WAD,
} from "@app/shared";
import type { RangeKey } from "../../lib/chartWords";
import { displayTicker } from "../../lib/display";
import type { Order } from "../../lib/order";
import { spendableOf } from "../../lib/paying";
import type { History } from "../../lib/queries";
import { quoteSale } from "../../lib/sale";
import type { Found } from "../BringParts";
import type { HomeData } from "../HomeView";

interface SampleStock {
  token: Address;
  ticker: string;
  raw: bigint;
  priceE8: bigint;
}

function sample(ticker: string, whole: bigint, dollars: bigint): SampleStock {
  const stock = STOCKS.find((s) => s.ticker === ticker);
  if (!stock) throw new Error(`${ticker} is not on the allowlist`);
  return { token: stock.token, ticker, raw: whole * WAD, priceE8: dollars * 100_000_000n };
}

export const AAPL = sample("AAPLx", 10n, 340n);
export const NVDA = sample("NVDAx", 12n, 190n);
const SPY = sample("SPYx", 3n, 680n);
/** What the sample account holds. One sample token is one share. */
export const HELD = [AAPL, NVDA, SPY];
const CASH_RAW = 640_000_000n;

/** What rises out of the pouch at the top of the page: an example, shown with real prices. */
export const RISING = (
  [
    ["MSFTx", 2n],
    ["NVDAx", 12n],
    ["AAPLx", 10n],
    ["SPYx", 3n],
    ["TSLAx", 4n],
  ] as const
).map(([ticker, shares]) => ({ ...sample(ticker, shares, 1n), shares: shares.toString() }));

/** What people pay with in the moving picture, and what the other side gets. */
export const PAID_WITH = [
  { stock: sample("TSLAx", 1n, 400n), usdcRaw: 25_000_000n },
  { stock: AAPL, usdcRaw: 120_000_000n },
  { stock: NVDA, usdcRaw: 9_500_000n },
  { stock: SPY, usdcRaw: 48_000_000n },
  { stock: sample("MSFTx", 1n, 480n), usdcRaw: 60_000_000n },
];

/** "9.9290 AAPL", cut to four decimals. */
export const four = (raw: bigint) => {
  const [whole, frac = ""] = formatShares(raw, WAD, 4).split(".");
  return `${whole}.${frac.padEnd(4, "0")}`;
};
export const shares = (raw: bigint, s: SampleStock) => `${four(raw)} ${displayTicker(s.ticker)}`;
/** Shares a payment sells, the fee on top, rounded up (R6). */
export const soldFor = (usdcRaw: bigint, s: SampleStock) => rawNeededForUsdc(usdcRaw + pouchFee(usdcRaw), s.priceE8);

export const CAFE = "Café Mila";
/** Made up, and only ever shown inside a picture of a phone. */
export const CAFE_ADDRESS: Address = "0x5c2e9a41d07b3f6688c1e4a20b9d7735fa16ca3e";
export const SELF: Address = "0x0000000000000000000000000000000000000001";
const NOBODY: Address = "0x0000000000000000000000000000000000000000";

/** The same object the app shows and signs. Nothing here is signed, so the parts that only matter onchain are empty. */
export function payOrder(usdcRaw: bigint, from: SampleStock = AAPL): Order {
  const fee = pouchFee(usdcRaw);
  const { maxSold, about } = quoteSale({
    total: usdcRaw + fee,
    held: from.raw,
    shareE8: from.priceE8,
    multiplierWad: WAD,
    poolE8: from.priceE8,
  });
  const sale = {
    stock: from.token,
    maxSold,
    pool: NOBODY,
    cash: CASH.usdc,
    to: CAFE_ADDRESS,
    amount: usdcRaw,
    fee,
    feeTo: NOBODY,
    paymentId: `0x${"00".repeat(32)}` as const,
    nonce: 0n,
    deadline: 0n,
  };
  return { kind: "sale", sale, about };
}
/** The stock itself to someone else: nothing is sold. */
export const ADA = "Ada";
const ADA_ADDRESS: Address = "0xa7d1305e8c44fb0926e1d5b33f8a90c27de41b65";
export function sendOrder(raw: bigint): Order {
  return {
    kind: "payment",
    payment: {
      token: NVDA.token,
      to: ADA_ADDRESS,
      amount: raw,
      fee: pouchFee(raw),
      feeTo: NOBODY,
      paymentId: `0x${"00".repeat(32)}`,
      nonce: 0n,
      deadline: 0n,
    },
  };
}
/** What the confirm sheet needs to know about the holding that pays. */
export const RATES = HELD.map((s) => ({ token: s.token, multiplierWad: WAD, kind: "stock" as const, raw: s.raw }));

const worth = (s: SampleStock) => valueUsdcRaw(s.raw, s.priceE8);

export const HOME: HomeData = {
  kind: "ready",
  cashUsdcRaw: CASH_RAW,
  spendableUsdcRaw: spendableOf([
    { token: CASH.usdc, kind: "cash", stock: undefined, raw: CASH_RAW, valueUsdcRaw: CASH_RAW },
    ...HELD.map((s) => ({
      token: s.token,
      kind: "stock" as const,
      stock: s.token,
      raw: s.raw,
      valueUsdcRaw: worth(s),
    })),
  ]),
  stocks: HELD.map((s) => ({
    token: s.token,
    ticker: s.ticker,
    sharesAmount: s.raw,
    valueUsdcRaw: worth(s),
    shareE8: s.priceE8,
  })),
};

/** What the sample OKX Wallet holds. */
export const IN_OKX: Found[] = HELD.map((s) => ({
  token: s.token,
  ticker: s.ticker,
  raw: s.raw,
  multiplierWad: WAD,
  valueUsdcRaw: worth(s),
}));

/* ---------- the line on Home */

const STEPS = 96;
const HOUR = 3_600;
const SPAN = { "1D": 24, "4D": 96, "1W": 168, "1M": 720, All: 720 } as const;
/** How far prices had to come, in hundredths of a percent, and how much they wandered on the way. */
const SHAPE = { "1D": [70, 30], "4D": [-120, 80], "1W": [210, 90], "1M": [480, 160], All: [480, 160] } as const;

/** A made-up path that ends on the sample price: always the same one, so a reload doesn't change the past. */
function path(range: RangeKey, which: number): bigint[] {
  const [climb, wander] = SHAPE[range];
  const wave = (i: number) =>
    Math.sin(i * 0.11 + which * 1.7) + 0.55 * Math.sin(i * 0.31 + which) + 0.3 * Math.sin(i * 0.83 + which * 2.3);
  return Array.from(
    { length: STEPS + 1 },
    (_, i) =>
      BigInt(Math.round(-climb * (1 - i / STEPS) * (1 + which * 0.25) + wander * 0.6 * (wave(i) - wave(STEPS)))), // r1-ok: made-up movement, drawn and never charged
  );
}

const COFFEE = 24_000_000n;
const paidAt = (now: number) => now - 7 * HOUR;

export function sampleHistory(range: RangeKey, now: number): History {
  const step = (SPAN[range] * HOUR) / STEPS;
  const paths = HELD.map((_, n) => path(range, n));
  const moments = Array.from({ length: STEPS + 1 }, (_, i) => {
    const time = now - Math.round((STEPS - i) * step); // r1-ok: a time
    const before = time < paidAt(now);
    return {
      block: BigInt(i),
      time,
      priceE8: STOCKS.map((s) => {
        const n = HELD.findIndex((h) => h.token === s.token);
        const held = HELD[n];
        return held ? (held.priceE8 * (10_000n + (paths[n]?.[i] ?? 0n))) / 10_000n : null;
      }),
      rateWad: STOCKS.map(() => WAD),
      held: LISTED_TOKENS.map((t) => {
        if (t === CASH.usdc) return CASH_RAW;
        const raw = HELD.find((h) => h.token === t)?.raw ?? 0n;
        return before && t === AAPL.token ? raw + soldFor(COFFEE, AAPL) : raw;
      }),
    };
  });
  return { moments };
}

/** What happened lately in the sample account, newest first. The coffee shows as a small square on the line too. */
export const lately = (now: number): ActivityItem[] => {
  const before = { ...coffee(now), other: ADA_ADDRESS };
  return [
    { ...coffee(now), sold: [{ stock: AAPL.token, raw: soldFor(COFFEE, AAPL) }] },
    { ...before, id: "received", kind: "received", amount: 120_000_000n, time: now - 26 * HOUR },
    { ...before, id: "sent", kind: "sent", token: NVDA.token, amount: WAD, time: now - 75 * HOUR },
  ];
};
export const nameOf = (i: ActivityItem) => (i.other === ADA_ADDRESS ? ADA : CAFE);

/** The coffee that shows as a small square on the line. */
export const coffee = (now: number): ActivityItem => ({
  id: "sample",
  kind: "paid",
  txHash: `0x${"00".repeat(32)}`,
  block: 0n,
  index: 0,
  time: paidAt(now),
  token: CASH.usdc,
  amount: COFFEE,
  fee: pouchFee(COFFEE),
  other: CAFE_ADDRESS,
});
