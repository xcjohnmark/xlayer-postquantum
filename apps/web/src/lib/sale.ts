/**
 * How much stock a sale may take. The issuer's price (through the relayer) must agree with the pool's and with
 * Chainlink's (both read from X Layer), wherever Chainlink has one. The signed maximum comes from the issuer's price, so moving the pool can't raise it.
 */

import { BPS, maxInWithTolerance, rawNeededForUsdc, smaller, WAD } from "@app/shared";

/** The pool may be at most 2% from the issuer's price. In normal trading they are within 0.1%. */
export const MAX_GAP_BPS = 200n;
/** The most a sale may cost above the issuer's price: the pool's 0.05% fee, its depth, and movement while signing. */
export const TOLERANCE_BPS = 100n;

export class SaleRefused extends Error {
  constructor(
    readonly code: "UNPRICED" | "PRICE_GAP_TOO_WIDE" | "INSUFFICIENT_SPENDABLE",
    message: string,
  ) {
    super(message);
  }
}

export interface SaleInput {
  /** Cash the sale must raise: the amount and the fee (6 decimals). */
  total: bigint;
  /** Wrapped tokens held. */
  held: bigint;
  /** The issuer's price for one share. */
  shareE8: bigint;
  /** Shares per wrapped token. */
  multiplierWad: bigint;
  /** The pool's price for one wrapped token. */
  poolE8: bigint | null;
  /** Chainlink's price for one wrapped token: null when it is stale, absent when the stock has no feed. */
  feedE8?: bigint | null | undefined;
}

/** The issuer's price for one wrapped token, once the pool agrees with it. */
export function agreedPriceE8(i: Pick<SaleInput, "shareE8" | "multiplierWad" | "poolE8" | "feedE8">): bigint {
  const issuerE8 = (i.shareE8 * i.multiplierWad) / WAD;
  if (i.poolE8 === null || i.poolE8 <= 0n || issuerE8 <= 0n || i.feedE8 === null) {
    throw new SaleRefused("UNPRICED", "There's no price for this stock right now, so it can't be traded.");
  }
  const far = (e8: bigint) => (e8 > issuerE8 ? e8 - issuerE8 : issuerE8 - e8) * BPS > issuerE8 * MAX_GAP_BPS;
  if (far(i.poolE8) || (i.feedE8 !== undefined && far(i.feedE8))) {
    throw new SaleRefused(
      "PRICE_GAP_TOO_WIDE",
      "This stock is trading too far from its last price. To protect you, it can't be traded right now.",
    );
  }
  return issuerE8;
}

export function quoteSale(i: SaleInput): { maxSold: bigint; about: bigint } {
  const issuerE8 = agreedPriceE8(i);
  const about = rawNeededForUsdc(i.total, i.poolE8 as bigint);
  if (about > i.held) {
    throw new SaleRefused("INSUFFICIENT_SPENDABLE", "You don't have enough of this stock for that amount.");
  }
  const most = maxInWithTolerance(rawNeededForUsdc(i.total, issuerE8), TOLERANCE_BPS);
  return { maxSold: smaller(most, i.held), about };
}
