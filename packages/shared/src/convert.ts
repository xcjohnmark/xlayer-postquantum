/**
 * The rules for a `convertAndPay` instruction (technical.md §9.6), checked by the relayer before it delivers one. The
 * contract makes sure every signed limit holds; it can't know whether a limit was a fair one. These rules do.
 */

import { type Address, CASH, DOLLAR_POOLS, STOCKS } from "./addresses";
import type { Conversion } from "./quantum";
import { STEP, type Step } from "./steps";
import { BPS, pouchFee, WAD } from "./units";

/** More steps than any payment needs: three cash tokens and every stock in both forms would still fit. */
export const MAX_STEPS = 24;
/** The most value one step may lose against the issuer's price. The wallet signs 1%; the rest is for prices moving. */
export const STEP_LOSS_BPS = 300n;

/** The issuer's price for one share, and the shares in one wrapped token. */
export interface Reference {
  shareE8: bigint;
  multiplierWad: bigint;
}
export type References = ReadonlyMap<Address, Reference>;

const isCash = (token: Address) => Object.values<Address>(CASH).includes(token);
export const isTrade = (s: Pick<Step, "action">) => s.action === STEP.sell || s.action === STEP.buy;

/** True for a trade in a listed token's own pool, or a listed stock changing between its two forms. */
export function stepAllowed(s: Step): boolean {
  const pair = (a: Address, b: Address) =>
    (s.tokenIn === a && s.tokenOut === b) || (s.tokenIn === b && s.tokenOut === a);
  if (s.action === STEP.wrap) return STOCKS.some((x) => s.tokenIn === x.xStock && s.tokenOut === x.token);
  if (s.action === STEP.unwrap) return STOCKS.some((x) => s.tokenIn === x.token && s.tokenOut === x.xStock);
  return (
    STOCKS.some((x) => x.pool === s.pool && pair(x.token, CASH[x.poolCash])) ||
    DOLLAR_POOLS.some((p) => p.pool === s.pool && pair(CASH[p.pair[0]], CASH[p.pair[1]]))
  );
}

/** The listed stocks an instruction touches, whose prices are needed to judge it. */
export const stocksIn = (c: Pick<Conversion, "steps">) =>
  STOCKS.filter((x) =>
    c.steps.some((s) => [s.tokenIn, s.tokenOut].some((token) => token === x.token || token === x.xStock)),
  );

/** The smallest fee this instruction may carry (§9.5). Changing a stock's form moves nothing out, so it is free. */
export function feeDue(c: Conversion, account: Address): bigint | null {
  if (c.to === account && !c.steps.some(isTrade)) return 0n;
  if (c.feeToken === c.token) return pouchFee(c.amount);
  // A swap pays its fee in the dollar in the middle, on the dollars it raised.
  if (!isCash(c.feeToken)) return null;
  const raised = c.steps.reduce((n, s) => (s.tokenOut === c.feeToken ? n + s.amountOut : n), 0n);
  return raised > c.fee ? pouchFee(raised - c.fee) : null;
}

/** Dollars (6 decimals) times 1e20, so that nothing is rounded before two values are compared (R8). */
function worth(token: Address, raw: bigint, refs: References): bigint | null {
  if (isCash(token)) return raw * 10n ** 20n;
  const stock = STOCKS.find((s) => s.token === token || s.xStock === token);
  const ref = stock && refs.get(stock.token);
  if (!ref || ref.shareE8 <= 0n || ref.multiplierWad <= 0n) return null;
  return token === stock.token ? (raw * ref.shareE8 * ref.multiplierWad) / WAD : raw * ref.shareE8;
}

/**
 * True when no step may give away more than `STEP_LOSS_BPS` of its value. A step that spends "all raised so far"
 * (`amountIn` 0) is measured against the least the steps before it promised.
 */
export function stepsFair(c: Conversion, refs: References): boolean {
  const raised = new Map<Address, bigint>();
  const aside = (token: Address) => (token === c.feeToken ? c.fee : 0n);
  return c.steps.every((s) => {
    const all = s.amountIn === 0n;
    const amountIn = all ? (raised.get(s.tokenIn) ?? 0n) - aside(s.tokenIn) : s.amountIn;
    if (all) raised.set(s.tokenIn, aside(s.tokenIn));
    raised.set(s.tokenOut, (raised.get(s.tokenOut) ?? 0n) + s.amountOut);
    if (amountIn <= 0n || s.amountOut <= 0n) return false;
    const [gives, gets] = [worth(s.tokenIn, amountIn, refs), worth(s.tokenOut, s.amountOut, refs)];
    return gives !== null && gets !== null && gets * BPS >= gives * (BPS - STEP_LOSS_BPS);
  });
}
