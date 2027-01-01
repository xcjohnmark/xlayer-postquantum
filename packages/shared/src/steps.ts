/**
 * The steps of a conversion (technical.md §9.6). Apart from the signing code, so pages that only show or price a
 * conversion never load it.
 */

import type { Address } from "./addresses";

/** What one step of a conversion does, as the contract numbers them. */
export const STEP = {
  /** Sell exactly `amountIn` in `pool`, for at least `amountOut`. */
  sell: 0,
  /** Buy exactly `amountOut` in `pool`, for at most `amountIn`. */
  buy: 1,
  /** Turn exactly `amountIn` of a plain xStock into `tokenOut`, its wrapped form. */
  wrap: 2,
  /** Turn exactly `amountIn` of `tokenIn`, a wrapped xStock, into its plain form. */
  unwrap: 3,
} as const;

export interface Step {
  action: (typeof STEP)[keyof typeof STEP];
  /** The pool to trade in. Zero when wrapping or unwrapping. */
  pool: Address;
  tokenIn: Address;
  tokenOut: Address;
  /** Zero means everything this instruction has raised in `tokenIn` so far, less the fee if it is in that token. */
  amountIn: bigint;
  /** Always a real minimum from a reference price, on every step: the contract can't tell a bad price from a good one. */
  amountOut: bigint;
}
