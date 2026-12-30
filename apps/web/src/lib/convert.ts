/**
 * Works out the steps of a `convertAndPay` instruction: paying from several holdings at once, spending plain xStocks,
 * and swapping one stock for another. Pure: prices come in, a list of steps comes out. Every limit comes from the
 * issuer's price (sale.ts), so moving a pool can't loosen it.
 */

import {
  type Address,
  BPS,
  CASH,
  ceilDiv,
  DOLLAR_POOLS,
  larger,
  maxInWithTolerance,
  minOutWithSlippage,
  pouchFee,
  rawNeededForUsdc,
  STEP,
  type Step,
  type StockConfig,
  smaller,
  stockByToken,
  valueUsdcRaw,
  WAD,
} from "@app/shared";
import type { Asset } from "./chain";
import { agreedPriceE8, quoteSale, type SaleInput, SaleRefused, TOLERANCE_BPS } from "./sale";

/** What one stock costs now, from both sources. */
export type Quote = Pick<SaleInput, "shareE8" | "multiplierWad" | "poolE8">;
export type Quotes = ReadonlyMap<Address, Quote>;

/** Changing one dollar into another may cost 0.3%. What isn't needed stays in the account as cash. */
export const DOLLAR_BPS = 30n;
/** Wrapping loses at most a rounding unit; this leaves room for a dividend landing in between. */
const WRAP_BPS = 10n;
/** What a stock pool and a dollar pool keep of each trade. */
const POOL_FEE_BPS = 5n;
const DOLLAR_FEE_BPS = 1n;

const NO_POOL: Address = "0x0000000000000000000000000000000000000000";
const less = (raw: bigint, bps: bigint) => minOutWithSlippage(raw, bps);

/** One holding given up: about how much, and the most the signature allows. In raw units of `token`. */
export interface Given {
  token: Address;
  about: bigint;
  most: bigint;
}

type Source = Pick<Asset, "token" | "kind" | "stock" | "raw" | "valueUsdcRaw">;

const dollarPool = (a: Address, b: Address) =>
  DOLLAR_POOLS.find((p) => {
    const [x, y] = [CASH[p.pair[0]], CASH[p.pair[1]]] as Address[];
    return (x === a && y === b) || (x === b && y === a);
  })?.pool;

const wrapStep = (s: StockConfig, plain: bigint, rate: bigint): Step => ({
  action: STEP.wrap,
  pool: NO_POOL,
  tokenIn: s.xStock,
  tokenOut: s.token,
  amountIn: plain,
  amountOut: less((plain * WAD) / rate, WRAP_BPS),
});

/** The most dollars this holding can add to a payment made in `cash`. An estimate for the screen, from the pool's price. */
export function reach(a: Source, cash: Address): bigint {
  const own = a.kind === "cash" ? a.token : CASH[stockByToken(a.stock as Address)?.poolCash ?? "usdc"];
  const dollars = a.kind === "cash" ? a.raw : ((a.valueUsdcRaw ?? 0n) * BPS) / (BPS + TOLERANCE_BPS + WRAP_BPS);
  if (own === cash) return dollars;
  return dollarPool(own, cash) ? (dollars * BPS) / (BPS + DOLLAR_BPS) : 0n;
}

/** Cash first, then the largest stock holdings, so that as few as possible are sold. */
export const inOrder = <T extends Source>(sources: readonly T[]): T[] => {
  const size = (a: T) => (a.kind === "cash" ? 10n ** 40n : 0n) + (a.valueUsdcRaw ?? 0n);
  return [...sources].sort((a, b) => (size(a) < size(b) ? 1 : size(a) > size(b) ? -1 : 0));
};

/**
 * Raises exactly `total` of `cash` from the sources, in the order given. Cash of the right kind is simply used; other
 * cash is exchanged; stock is sold, just enough of it.
 */
export function planPayment(i: { sources: readonly Source[]; cash: Address; total: bigint; quotes: Quotes }): {
  steps: Step[];
  given: Given[];
} {
  const given: Given[] = [];
  const plain: Step[] = [];
  const wrapped: Step[] = [];
  const exchanged: Step[] = [];
  /** Dollars of another kind that the stock sales must raise, by kind. */
  const other = new Map<Address, bigint>();
  let missing = i.total;
  const take = (most: bigint) => {
    const part = smaller(most, missing);
    missing -= part;
    return part;
  };
  let refused: SaleRefused | undefined;
  for (const a of i.sources) {
    if (missing === 0n) break;
    if (a.kind === "cash") {
      if (a.token === i.cash) {
        const part = take(a.raw);
        if (part > 0n) given.push({ token: a.token, about: part, most: part });
        continue;
      }
      const pool = dollarPool(a.token, i.cash);
      const part = pool ? take(reach(a, i.cash)) : 0n;
      if (!pool || part === 0n) continue;
      const most = smaller(maxInWithTolerance(part, DOLLAR_BPS), a.raw);
      exchanged.push({
        action: STEP.buy,
        pool,
        tokenIn: a.token,
        tokenOut: i.cash,
        amountIn: most,
        amountOut: part,
      });
      given.push({ token: a.token, about: part, most });
      continue;
    }
    const s = stockByToken(a.stock as Address);
    const q = i.quotes.get(a.stock as Address);
    if (!s || !q) continue;
    const isPlain = a.token === s.xStock;
    try {
      const priceE8 = agreedPriceE8(q);
      const own = CASH[s.poolCash];
      const hop = own === i.cash ? undefined : dollarPool(own, i.cash);
      if (own !== i.cash && !hop) continue;
      const held = isPlain ? less((a.raw * WAD) / q.multiplierWad, WRAP_BPS) : a.raw;
      // The most this holding raises even at the worst price allowed.
      const lowE8 = smaller(q.poolE8 as bigint, priceE8);
      const top = (valueUsdcRaw(held, lowE8) * BPS) / (BPS + TOLERANCE_BPS);
      const part = take(hop ? (top * BPS) / (BPS + DOLLAR_BPS) : top);
      if (part === 0n) continue;
      const raise = hop ? maxInWithTolerance(part, DOLLAR_BPS) : part;
      const { maxSold, about } = quoteSale({ ...q, total: raise, held });
      const trade = { action: STEP.buy, pool: s.pool, tokenIn: s.token, tokenOut: own, amountOut: raise };
      if (isPlain) {
        const shares = (raw: bigint) => ceilDiv(raw * q.multiplierWad, WAD);
        const most = smaller(ceilDiv(shares(maxSold) * BPS, BPS - WRAP_BPS), a.raw);
        plain.push(wrapStep(s, most, q.multiplierWad), { ...trade, amountIn: 0n });
        given.push({ token: a.token, about: shares(about), most });
      } else {
        wrapped.push({ ...trade, amountIn: maxSold });
        given.push({ token: a.token, about, most: maxSold });
      }
      if (hop) other.set(own, (other.get(own) ?? 0n) + part);
    } catch (e) {
      // This one can't be sold now. The others may still be enough.
      if (!(e instanceof SaleRefused)) throw e;
      refused ??= e;
    }
  }
  if (missing > 0n) {
    throw refused ?? new SaleRefused("INSUFFICIENT_SPENDABLE", "You don't have enough for that amount.");
  }
  // "All raised so far" counts from what was held at the start, so the steps that use it come before any step that
  // spends the same token out of the holding itself: plain stock before wrapped, raised dollars before held ones.
  const raised = [...other].map(
    ([own, part]): Step => ({
      action: STEP.buy,
      pool: dollarPool(own, i.cash) as Address,
      tokenIn: own,
      tokenOut: i.cash,
      amountIn: 0n,
      amountOut: part,
    }),
  );
  return { steps: [...plain, ...wrapped, ...raised, ...exchanged], given };
}

export interface SwapPlan {
  steps: Step[];
  given: Given;
  /** The new stock, wrapped: about how much, and the least the signature accepts. */
  about: bigint;
  least: bigint;
  feeToken: Address;
  fee: bigint;
  /** How much less than the issuer's prices would give, fee included, in hundredths of a percent. */
  costBps: bigint;
}

/** Turns exactly `raw` of one stock into another. The fee is taken once, from the dollars in the middle. */
export function planSwap(i: {
  from: Pick<Asset, "token" | "stock">;
  raw: bigint;
  to: Address;
  quotes: Quotes;
}): SwapPlan {
  const [a, b] = [stockByToken(i.from.stock as Address), stockByToken(i.to)];
  const [qa, qb] = [i.quotes.get(i.from.stock as Address), i.quotes.get(i.to)];
  if (!a || !b || !qa || !qb || a === b) throw new SaleRefused("UNPRICED", "These two stocks can't be swapped.");
  const [fairA, fairB] = [agreedPriceE8(qa), agreedPriceE8(qb)];
  const [poolA, poolB] = [qa.poolE8 as bigint, qb.poolE8 as bigint];
  const [cashA, cashB] = [CASH[a.poolCash], CASH[b.poolCash]] as Address[] as [Address, Address];
  const steps: Step[] = [];
  let sell = i.raw;
  if (i.from.token === a.xStock) {
    const wrap = wrapStep(a, i.raw, qa.multiplierWad);
    steps.push(wrap);
    sell = wrap.amountOut;
  }
  const dollars = less(valueUsdcRaw(sell, poolA), POOL_FEE_BPS);
  const fee = pouchFee(dollars);
  const atLeast = less(valueUsdcRaw(sell, fairA), TOLERANCE_BPS);
  if (atLeast <= fee) throw new SaleRefused("INSUFFICIENT_SPENDABLE", "That amount is too small to swap.");
  steps.push({
    action: STEP.sell,
    pool: a.pool,
    tokenIn: a.token,
    tokenOut: cashA,
    amountIn: steps.length ? 0n : i.raw,
    amountOut: atLeast,
  });
  let [spend, spendAtLeast] = [dollars - fee, atLeast - fee];
  const hop = cashA === cashB ? undefined : dollarPool(cashA, cashB);
  if (cashA !== cashB) {
    if (!hop) throw new SaleRefused("UNPRICED", "These two stocks can't be swapped.");
    [spend, spendAtLeast] = [less(spend, DOLLAR_FEE_BPS), less(spendAtLeast, DOLLAR_BPS)];
    steps.push({
      action: STEP.sell,
      pool: hop,
      tokenIn: cashA,
      tokenOut: cashB,
      amountIn: 0n,
      amountOut: spendAtLeast,
    });
  }
  const floor = less((spendAtLeast * 10n ** 20n) / fairB, TOLERANCE_BPS);
  if (floor === 0n) throw new SaleRefused("INSUFFICIENT_SPENDABLE", "That amount is too small to swap.");
  steps.push({ action: STEP.sell, pool: b.pool, tokenIn: cashB, tokenOut: b.token, amountIn: 0n, amountOut: floor });
  const about = less((spend * 10n ** 20n) / poolB, POOL_FEE_BPS);
  const fair = rawNeededForUsdc(valueUsdcRaw(sell, fairA), fairB);
  return {
    steps,
    given: { token: i.from.token, about: i.raw, most: i.raw },
    about,
    // The whole swap may lose 1% from here, not 1% at each step.
    least: larger(less(about, TOLERANCE_BPS), floor),
    feeToken: cashA,
    fee,
    costBps: fair > about ? ((fair - about) * BPS) / fair : 0n,
  };
}
