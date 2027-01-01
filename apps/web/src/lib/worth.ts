/**
 * What the market did to someone's stocks (product.md §5.8). Pure and exact: every amount is a bigint. Everything is
 * counted in wrapped tokens, because a plain xStock's balance grows with a dividend while its price for one share falls,
 * and the wrapped price has both in it.
 */

import {
  type ActivityItem,
  type Address,
  CASH,
  LISTED_TOKENS,
  perSharePriceE8,
  STOCKS,
  sharesFromRaw,
  valueUsdcRaw,
  WAD,
} from "@app/shared";

/** The prices, rates and balances at one past block. The lists follow STOCKS and LISTED_TOKENS. */
export interface Moment {
  block: bigint;
  /** Unix seconds, from the block itself. */
  time: number;
  /** Dollars per wrapped token (8 decimals), or null where the pool had no price yet. */
  priceE8: readonly (bigint | null)[];
  /** Shares per wrapped token (18 decimals). */
  rateWad: readonly bigint[];
  /** Raw balance of every listed token. */
  held: readonly bigint[];
}

const at = (token: Address) => LISTED_TOKENS.indexOf(token);
const PLACES = STOCKS.map((s) => [at(s.token), at(s.xStock)] as const);
const CASH_PLACES = Object.values(CASH).map(at);
const E20 = 10n ** 20n;

/** How much of stock `i` was held, both forms together, in wrapped units. */
function wrappedHeld(m: Moment, i: number): bigint {
  const [w, p] = PLACES[i] as readonly [number, number];
  const rate = m.rateWad[i] ?? WAD;
  return (m.held[w] ?? 0n) + (rate > 0n ? ((m.held[p] ?? 0n) * WAD) / rate : 0n);
}
const cashHeld = (m: Moment) => CASH_PLACES.reduce((n, i) => n + (m.held[i] ?? 0n), 0n);

/** Drops a single stray trade: each price becomes the middle one of itself and its neighbours. The ends stay. */
export function steady(prices: readonly (bigint | null)[]): (bigint | null)[] {
  return prices.map((p, i) => {
    const [a, c] = [prices[i - 1], prices[i + 1]];
    if (p === null || a === null || c === null || a === undefined || c === undefined) return p;
    return [a, p, c].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0))[1] as bigint;
  });
}

export interface Worth {
  /** How far prices alone had moved the money since the range began, at each moment. Micro-dollars. */
  moved: bigint[];
  /** The same as a return, 1e18 = no change. Null where too little was held for a percentage to mean anything. */
  growthWad: (bigint | null)[];
}

/** Nothing came in or went out, so the first and last moments alone say what the market did. */
export const heldStill = (moments: readonly Moment[]) =>
  moments.every((m) => m.held.every((raw, i) => raw === moments[0]?.held[i]));

/** Under a dollar, a percentage says nothing. */
const LEAST = 1_000_000n * E20;

/** Adds up what each price move did to what was held at that moment. With `only`, for that one stock and no cash. */
export function worthOver(moments: readonly Moment[], only?: Address): Worth {
  const picked = STOCKS.map((s, i) => ({ s, i })).filter(({ s }) => !only || s.token === only);
  const prices = picked.map(({ i }) => steady(moments.map((m) => m.priceE8[i] ?? null)));
  let total = 0n;
  let growth = WAD;
  let counted = false;
  const moved = [0n];
  const growthWad: (bigint | null)[] = [null];
  for (let k = 1; k < moments.length; k++) {
    const before = moments[k - 1] as Moment;
    let value = only ? 0n : cashHeld(before) * E20;
    let change = 0n;
    picked.forEach(({ i }, n) => {
      const [p, q] = [prices[n]?.[k - 1] ?? null, prices[n]?.[k] ?? null];
      if (p === null || q === null) return;
      const raw = wrappedHeld(before, i);
      value += raw * p;
      change += raw * (q - p);
    });
    total += change;
    if (value >= LEAST) {
      counted = true;
      growth = (growth * (value + change)) / value;
    }
    const dollars = total / E20;
    moved.push(dollars);
    // After money came or went, dollars and percent can point different ways. Then only dollars are said.
    const agree = dollars === 0n || dollars > 0n === growth > WAD;
    growthWad.push(counted && agree ? growth : null);
  }
  return { moved, growthWad };
}

/** One stock's price for one share (8 decimals) at each moment it had one. */
export function sharePrices(moments: readonly Moment[], stock: Address): { m: Moment; e8: bigint }[] {
  const i = STOCKS.findIndex((s) => s.token === stock);
  const prices = steady(moments.map((m) => m.priceE8[i] ?? null));
  return moments.flatMap((m, k) => {
    const p = prices[k];
    return p ? [{ m, e8: perSharePriceE8(p, m.rateWad[i] ?? WAD) }] : [];
  });
}

/** What was held of one stock at a moment: shares, and what they were worth. */
export function heldThen(m: Moment, stock: Address): { shares: bigint; usdcRaw: bigint } {
  const i = STOCKS.findIndex((s) => s.token === stock);
  const raw = wrappedHeld(m, i);
  return { shares: sharesFromRaw(raw, m.rateWad[i] ?? WAD), usdcRaw: valueUsdcRaw(raw, m.priceE8[i] ?? 0n) };
}

/** What each listed token was worth at a moment, in the shape Pay's own rules read. */
export function assetsThen(m: Moment) {
  const cash = Object.values(CASH).map((token) => {
    const raw = m.held[at(token)] ?? 0n;
    return { token: token as Address, kind: "cash" as const, stock: undefined, raw, valueUsdcRaw: raw };
  });
  const stocks = STOCKS.flatMap((s, i) => {
    const [w, p] = PLACES[i] as readonly [number, number];
    const price = m.priceE8[i] ?? null;
    const rate = m.rateWad[i] ?? WAD;
    const [wrapped, plain] = [m.held[w] ?? 0n, m.held[p] ?? 0n];
    const share = price === null ? null : perSharePriceE8(price, rate);
    return [
      { token: s.token, raw: wrapped, valueUsdcRaw: price === null ? null : valueUsdcRaw(wrapped, price) },
      { token: s.xStock, raw: plain, valueUsdcRaw: share === null ? null : valueUsdcRaw(plain, share) },
    ].map((a) => ({ ...a, kind: "stock" as const, stock: s.token }));
  });
  return [...cash, ...stocks];
}

/** 1.0125 → "1.25%". Never a sign: the arrow and the words carry it. */
export function percentText(growthWad: bigint): string {
  const d = growthWad > WAD ? growthWad - WAD : WAD - growthWad;
  const hundredths = (d * 10_000n + WAD / 2n) / WAD;
  return `${hundredths / 100n}.${(hundredths % 100n).toString().padStart(2, "0")}%`;
}

/** Where on the line the person's own money moved, and what happened there. */
export interface Mark {
  i: number;
  items: ActivityItem[];
}

/** Your own money on the line: each item sits at the moment nearest to it. */
export function marksOn(moments: readonly { time: number }[], items: readonly ActivityItem[]): Mark[] {
  const [first, last] = [moments[0], moments.at(-1)];
  if (!first || !last) return [];
  const out = new Map<number, ActivityItem[]>();
  for (const item of items) {
    if (item.time < first.time || item.time > last.time || item.kind.startsWith("recovery")) continue;
    if (item.kind === "keys-changed" || item.kind === "rewrapped") continue;
    let i = moments.findIndex((m) => m.time >= item.time);
    const before = moments[i - 1];
    if (before && item.time - before.time < (moments[i]?.time ?? 0) - item.time) i -= 1;
    out.set(i, [...(out.get(i) ?? []), item]);
  }
  return [...out].map(([i, list]) => ({ i, items: list })).sort((a, b) => a.i - b.i);
}

/** One share now (8 decimals) and how it moved between two moments (1e18 = no change). Null without both prices. */
export function shareMove(
  before: Moment,
  now: Moment,
  stock: Address,
): { e8: bigint; growthWad: bigint | null } | null {
  const i = STOCKS.findIndex((s) => s.token === stock);
  const [p, q] = [before.priceE8[i] ?? null, now.priceE8[i] ?? null];
  if (!q) return null;
  return { e8: perSharePriceE8(q, now.rateWad[i] ?? WAD), growthWad: p ? (q * WAD) / p : null };
}
