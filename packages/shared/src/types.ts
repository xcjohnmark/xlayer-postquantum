/**
 * Branded integer types (technical.md §6.1, R1, R2, R7). A brand stops a USDC amount being passed where a raw stock
 * amount is expected, at compile time; the constructors range-check at run time.
 */

import { MAX_UINT256 } from "./units";

declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

/** Stock raw units (18 decimals). */
export type RawAmount = Brand<bigint, "RawAmount">;
/** USDC raw units (6 decimals). */
export type UsdcRaw = Brand<bigint, "UsdcRaw">;
/** USD in micro-dollars (6 decimals, the same scale as USDC). */
export type UsdMicros = Brand<bigint, "UsdMicros">;
/** USD per wrapped token, 8 decimals (as Chainlink prices it, multiplier included). */
export type PriceE8 = Brand<bigint, "PriceE8">;
/** Shares per token, 18 decimals. */
export type MultiplierWad = Brand<bigint, "MultiplierWad">;
/** Shares for display only (18 decimals, like the token). */
export type SharesAmount = Brand<bigint, "SharesAmount">;
/** Basis points, 0–10 000. */
export type Bps = Brand<bigint, "Bps">;

function checked(name: string, v: bigint, max: bigint): bigint {
  if (typeof v !== "bigint") throw new TypeError(`${name} must be a bigint`);
  if (v < 0n || v > max) throw new RangeError(`${name} out of range: ${v}`);
  return v;
}

export const rawAmount = (v: bigint): RawAmount => checked("RawAmount", v, MAX_UINT256) as RawAmount;
export const usdcRaw = (v: bigint): UsdcRaw => checked("UsdcRaw", v, MAX_UINT256) as UsdcRaw;
export const usdMicros = (v: bigint): UsdMicros => checked("UsdMicros", v, MAX_UINT256) as UsdMicros;
export const priceE8 = (v: bigint): PriceE8 => checked("PriceE8", v, MAX_UINT256) as PriceE8;
/** Multipliers are uint128 at most (ERC-8056); a stored 0 reads as 1.0. */
export const multiplierWad = (v: bigint): MultiplierWad =>
  checked("MultiplierWad", v === 0n ? 10n ** 18n : v, 2n ** 128n - 1n) as MultiplierWad;
export const sharesAmount = (v: bigint): SharesAmount => checked("SharesAmount", v, MAX_UINT256) as SharesAmount;
export const bps = (v: bigint): Bps => checked("Bps", v, 10_000n) as Bps;
