/**
 * Spend planner, delivery resolution and quote bounds (technical.md §12.2–12.3; product.md §2.4, §4.2.5, §5.3, §5.4;
 * plan 3.6). Suggestions only: the user can change every source before confirming, and the account enforces what they signed.
 * Amounts are USDC raw (6 decimals) unless named otherwise.
 */

import type { Address } from "./addresses";
import type { MarketState, Tier } from "./market";
import { BPS, maxInWithTolerance, minOutWithSlippage, pouchFee, valueUsdcRaw } from "./units";

export const MIN_CONVERSION_USDC = 1_000_000n; // $1.00
export const MIN_SEND_USDC = 10_000n; // $0.01 equivalent (technical.md §9.5)
export const MAX_IN_TOLERANCE_BPS = 50n;
export const SLIPPAGE_LIVE_BPS = 50n;
export const SLIPPAGE_CLOSED_BPS = 100n;
export const FIRST_PAYMENT_CONFIRM_USDC = 250_000_000n; // $250

export interface StockHolding {
  token: Address;
  raw: bigint;
  /** Reference price, USD per wrapped token, 8 decimals. */
  priceE8: bigint;
  state: MarketState;
  tier: Tier;
  maxSafeSizeUsdc: bigint;
}

export interface SpendSettings {
  cashFirst: boolean;
  spendingOrder: readonly Address[];
  neverSpend: readonly Address[];
}

export type DeliveryChoice = { kind: "cash" } | { kind: "stock"; token: Address };

export interface PlanInput {
  /** What the recipient receives, in USD (USDC raw). */
  amountUsdc: bigint;
  delivery: DeliveryChoice;
  cashUsdc: bigint;
  stocks: readonly StockHolding[];
  settings: SpendSettings;
  afterHoursConsent: boolean;
  feeBps: bigint;
  /** The most any one stock leg may raise: the stock's safe size, or the user's tier limit if that is lower. */
  perLegCapUsdc?: bigint;
  /** The user's per-payment limit for their tier (product.md §10.3). */
  perPaymentLimitUsdc?: bigint;
}

export interface PlanLeg {
  /** "cash" or the stock's address. */
  source: "cash" | Address;
  /** Cash used, or the exact USDC this stock leg must raise (its `usdcOut`). */
  usdc: bigint;
}

export type PlanError = "INSUFFICIENT_SPENDABLE" | "AMOUNT_TOO_SMALL" | "LIMIT_REACHED" | "NEEDS_AFTER_HOURS_CONSENT";

export type Plan =
  | { ok: true; kind: "asIs"; token: Address; feeUsdc: bigint }
  | { ok: true; kind: "cash" | "convert"; legs: PlanLeg[]; feeUsdc: bigint; totalUsdc: bigint }
  | { ok: false; code: PlanError; maxUsdc?: bigint };

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** How much each usable stock can raise right now, in the order the planner should use them. */
function stockCapacity(input: Omit<PlanInput, "amountUsdc">, consent: boolean, exclude?: Address) {
  const never = new Set(input.settings.neverSpend.map((a) => a.toLowerCase()));
  const order = input.settings.spendingOrder.map((a) => a.toLowerCase());
  const usable = input.stocks.filter((s) => {
    if (never.has(s.token.toLowerCase()) || (exclude && same(s.token, exclude)) || s.raw === 0n) return false;
    if (s.tier === 3) return false;
    if (s.state === "LIVE") return true;
    return s.state === "CLOSED" && s.tier === 1 && consent;
  });
  usable.sort((a, b) => {
    const ia = order.indexOf(a.token.toLowerCase());
    const ib = order.indexOf(b.token.toLowerCase());
    if (ia !== ib) return (ia === -1 ? Number.MAX_SAFE_INTEGER : ia) - (ib === -1 ? Number.MAX_SAFE_INTEGER : ib);
    return a.maxSafeSizeUsdc === b.maxSafeSizeUsdc ? 0 : a.maxSafeSizeUsdc > b.maxSafeSizeUsdc ? -1 : 1;
  });
  return usable.map((s) => {
    let cap = s.state === "CLOSED" ? s.maxSafeSizeUsdc / 2n : s.maxSafeSizeUsdc; // halved after hours (§8.3)
    if (input.perLegCapUsdc !== undefined && input.perLegCapUsdc < cap) cap = input.perLegCapUsdc;
    const value = valueUsdcRaw(s.raw, s.priceE8);
    if (value < cap) cap = value;
    return { token: s.token, cap };
  });
}

/** The largest X with X + fee(X) ≤ budget. */
function maxBeforeFee(budget: bigint, feeBps: bigint): bigint {
  let x = (budget * BPS) / (BPS + feeBps);
  while (x > 0n && x + pouchFee(x, feeBps) > budget) x -= 1n;
  return x;
}

/** technical.md §12.3. */
export function plan(input: PlanInput): Plan {
  const { amountUsdc, delivery, feeBps } = input;
  if (input.perPaymentLimitUsdc !== undefined && amountUsdc > input.perPaymentLimitUsdc) {
    return { ok: false, code: "LIMIT_REACHED", maxUsdc: input.perPaymentLimitUsdc };
  }
  const fee = pouchFee(amountUsdc, feeBps);
  const need = amountUsdc + fee;

  // The payer spends exactly what the recipient wants: nothing converted (product.md §2.4, §4.3.2).
  if (delivery.kind === "stock") {
    const own = input.stocks.find((s) => same(s.token, delivery.token));
    const never = input.settings.neverSpend.some((a) => same(a, delivery.token));
    if (own && !never && valueUsdcRaw(own.raw, own.priceE8) >= need) {
      if (amountUsdc < MIN_SEND_USDC) return { ok: false, code: "AMOUNT_TOO_SMALL", maxUsdc: MIN_SEND_USDC };
      return { ok: true, kind: "asIs", token: delivery.token, feeUsdc: fee };
    }
  }

  const exclude = delivery.kind === "stock" ? delivery.token : undefined;
  const stocks = stockCapacity(input, input.afterHoursConsent, exclude);
  const legs: PlanLeg[] = [];
  let remaining = need;
  const useCash = (cap: bigint) => {
    if (remaining === 0n || cap === 0n) return;
    const take = cap < remaining ? cap : remaining;
    legs.push({ source: "cash", usdc: take });
    remaining -= take;
  };

  if (input.settings.cashFirst) useCash(input.cashUsdc);
  for (const s of stocks) {
    if (remaining === 0n) break;
    // biome-ignore lint/complexity/useMathMinMax: bigints; Math.min would turn them into floats (R1)
    const take = s.cap < remaining ? s.cap : remaining;
    if (take > 0n) {
      legs.push({ source: s.token, usdc: take });
      remaining -= take;
    }
  }
  if (!input.settings.cashFirst) useCash(input.cashUsdc);

  if (remaining > 0n) {
    const max = spendableNow({ ...input, amountUsdc: 0n });
    if (!input.afterHoursConsent) {
      const withConsent = spendableNow({ ...input, amountUsdc: 0n, afterHoursConsent: true });
      if (withConsent >= amountUsdc) return { ok: false, code: "NEEDS_AFTER_HOURS_CONSENT", maxUsdc: withConsent };
    }
    return { ok: false, code: "INSUFFICIENT_SPENDABLE", maxUsdc: max };
  }

  const converts = legs.some((l) => l.source !== "cash") || delivery.kind === "stock";
  const minimum = converts ? MIN_CONVERSION_USDC : MIN_SEND_USDC;
  if (amountUsdc < minimum) return { ok: false, code: "AMOUNT_TOO_SMALL", maxUsdc: minimum };
  return { ok: true, kind: converts ? "convert" : "cash", legs, feeUsdc: fee, totalUsdc: need };
}

/** "Spendable now" (product.md §5.4): the most `plan()` can deliver right now, so Home never promises more. */
export function spendableNow(input: Omit<PlanInput, "amountUsdc"> & { amountUsdc?: bigint }): bigint {
  const exclude = input.delivery.kind === "stock" ? input.delivery.token : undefined;
  let budget = input.cashUsdc;
  for (const s of stockCapacity(input, input.afterHoursConsent, exclude)) budget += s.cap;
  let max = maxBeforeFee(budget, input.feeBps);
  if (input.perPaymentLimitUsdc !== undefined && input.perPaymentLimitUsdc < max) max = input.perPaymentLimitUsdc;
  return max;
}

/*//////////////////////////////////////////////////////////////
                        DELIVERY RESOLUTION
//////////////////////////////////////////////////////////////*/

export interface ResolveInput {
  usdc: Address;
  /** From a verified signed request (receiveToken; zero = "any"). */
  request?: { receiveToken: Address; acceptStockWhenClosed: boolean };
  /** From the recipient's verified, signed receive preference. */
  preference?: { token: Address; acceptStockWhenClosed: boolean };
  /** Whether the chosen stock can be delivered to this recipient now: policy, pause, tier, pool depth. */
  canDeliverStock: (token: Address) => true | "RECIPIENT_BLOCKED" | "PAUSED" | "UNPRICED" | "POOL_TOO_THIN";
}

export interface Resolved {
  delivery: DeliveryChoice | { kind: "any" };
  source: "request" | "preference" | "default";
  /** Set when the recipient chose a stock but gets cash instead, with why (shown in the preview). */
  fallbackReason?: "RECIPIENT_BLOCKED" | "PAUSED" | "UNPRICED" | "POOL_TOO_THIN";
  acceptStockWhenClosed: boolean;
}

/** product.md §2.4: the request, then the recipient's signed Pouch setting, then cash for every other address. */
export function resolveDelivery(r: ResolveInput): Resolved {
  const chosen = r.request
    ? { token: r.request.receiveToken, accept: r.request.acceptStockWhenClosed, source: "request" as const }
    : r.preference
      ? { token: r.preference.token, accept: r.preference.acceptStockWhenClosed, source: "preference" as const }
      : undefined;
  if (!chosen) return { delivery: { kind: "cash" }, source: "default", acceptStockWhenClosed: false };
  if (/^0x0{40}$/i.test(chosen.token)) {
    return { delivery: { kind: "any" }, source: chosen.source, acceptStockWhenClosed: chosen.accept };
  }
  if (same(chosen.token, r.usdc)) {
    return { delivery: { kind: "cash" }, source: chosen.source, acceptStockWhenClosed: chosen.accept };
  }
  const can = r.canDeliverStock(chosen.token);
  if (can === true) {
    return {
      delivery: { kind: "stock", token: chosen.token },
      source: chosen.source,
      acceptStockWhenClosed: chosen.accept,
    };
  }
  return {
    delivery: { kind: "cash" },
    source: chosen.source,
    fallbackReason: can,
    acceptStockWhenClosed: chosen.accept,
  };
}

/*//////////////////////////////////////////////////////////////
                    BOUNDS, REFRESH, CONFIRMATIONS
//////////////////////////////////////////////////////////////*/

/** The signed maximum for a stock leg: what the quote needs plus 0.5%, rounded up (technical.md §6.2). */
export const signedMaxIn = (neededRaw: bigint): bigint => maxInWithTolerance(neededRaw, MAX_IN_TOLERANCE_BPS);

/** "You receive at least": the quoted output less 0.5% (LIVE) or 1% (CLOSED), rounded down. */
export const signedMinOut = (quotedOut: bigint, closed: boolean): bigint =>
  minOutWithSlippage(quotedOut, closed ? SLIPPAGE_CLOSED_BPS : SLIPPAGE_LIVE_BPS);

/** Preview lines that moved by more than 0.5% on a refresh: highlighted, and the user confirms again (§5.3). */
export function changedLines(
  before: Record<string, bigint>,
  after: Record<string, bigint>,
  thresholdBps = 50n,
): string[] {
  const changed: string[] = [];
  for (const [key, a] of Object.entries(after)) {
    const b = before[key];
    if (b === undefined) {
      changed.push(key);
      continue;
    }
    const diff = a > b ? a - b : b - a;
    if (b === 0n ? diff > 0n : diff * BPS > b * thresholdBps) changed.push(key);
  }
  return changed;
}

export interface ConfirmInput {
  amountUsdc: bigint;
  holdingsValueUsdc: bigint;
  /** The user's large-payment threshold (Settings); default 20% of holdings. */
  largeThresholdUsdc?: bigint;
  firstPaymentToAddress: boolean;
}

/** product.md §5.3: a payment above the large-payment threshold, or the first above $250 to a new address. */
export function needsSecondConfirmation(c: ConfirmInput): false | "LARGE" | "FIRST_TO_ADDRESS" {
  const threshold = c.largeThresholdUsdc ?? (c.holdingsValueUsdc * 20n) / 100n;
  if (c.amountUsdc > threshold) return "LARGE";
  if (c.firstPaymentToAddress && c.amountUsdc > FIRST_PAYMENT_CONFIRM_USDC) return "FIRST_TO_ADDRESS";
  return false;
}
