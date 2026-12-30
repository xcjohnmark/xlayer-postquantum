/**
 * Unit maths for Pouch (technical.md §6.1–§6.2, rules R1–R8).
 *
 * R1: every amount, price and multiplier is a bigint. `number` never touches an amount.
 * R6: amounts taken from the payer round UP; amounts delivered are exact; "at least" amounts round DOWN.
 *
 * Notation: raw = stock raw units (1e18), priceE8 = USD per whole token (1e8),
 * multiplierWad = shares per token (1e18), usdcRaw = USDC raw units (1e6).
 */

export const STOCK_DECIMALS = 18;
export const USDC_DECIMALS = 6;
export const PRICE_DECIMALS = 8;
export const WAD = 10n ** 18n;
export const BPS = 10_000n;
/** 0.5% Pouch fee (L3). It is part of what the user signs (§9.5). */
export const DEFAULT_FEE_BPS = 50n;
/** The most this code will ever ask a user to sign for: 1% (§9.5). */
export const MAX_FEE_BPS = 100n;
export const MAX_UINT256 = 2n ** 256n - 1n;

/** raw (1e18) × priceE8 (1e8) / 1e20 = usdcRaw (1e6). */
const RAW_PRICE_TO_USDC = 10n ** 20n;

function assertNonNegative(name: string, v: bigint): void {
  if (v < 0n) throw new RangeError(`${name} must not be negative`);
}

function assertPositive(name: string, v: bigint): void {
  if (v <= 0n) throw new RangeError(`${name} must be positive`);
}

/** R7: range-check before ABI encoding. */
export function assertUint256(name: string, v: bigint): bigint {
  if (v < 0n || v > MAX_UINT256) throw new RangeError(`${name} is outside uint256`);
  return v;
}

/** ceil(a / b) for non-negative a and positive b. */
export function ceilDiv(a: bigint, b: bigint): bigint {
  assertNonNegative("numerator", a);
  assertPositive("denominator", b);
  return a === 0n ? 0n : (a - 1n) / b + 1n;
}

/** The smaller of two amounts. `Math.min` would turn them into floats (R1). */
export const smaller = (a: bigint, b: bigint): bigint => (a < b ? a : b);
export const larger = (a: bigint, b: bigint): bigint => (a > b ? a : b);

/** Value of a holding in USDC raw units. Rounded down. */
export function valueUsdcRaw(raw: bigint, priceE8: bigint): bigint {
  assertNonNegative("raw", raw);
  assertPositive("priceE8", priceE8);
  return (raw * priceE8) / RAW_PRICE_TO_USDC;
}

/** Raw tokens needed to raise `usdcRaw` at `priceE8`. Rounded UP (taken from the payer). */
export function rawNeededForUsdc(usdcRaw: bigint, priceE8: bigint): bigint {
  assertNonNegative("usdcRaw", usdcRaw);
  assertPositive("priceE8", priceE8);
  return ceilDiv(usdcRaw * RAW_PRICE_TO_USDC, priceE8);
}

/** Shares for display only (R4). Rounded down. */
export function sharesFromRaw(raw: bigint, multiplierWad: bigint): bigint {
  assertNonNegative("raw", raw);
  assertPositive("multiplierWad", multiplierWad);
  return (raw * multiplierWad) / WAD;
}

/** Raw from shares: ONLY when a request written in shares is created (R4). Rounded UP. */
export function rawFromShares(shares: bigint, multiplierWad: bigint): bigint {
  assertNonNegative("shares", shares);
  assertPositive("multiplierWad", multiplierWad);
  return ceilDiv(shares * WAD, multiplierWad);
}

/** Per-share price for display only (R5): priceE8 × 1e18 / multiplierWad. */
export function perSharePriceE8(priceE8: bigint, multiplierWad: bigint): bigint {
  assertPositive("priceE8", priceE8);
  assertPositive("multiplierWad", multiplierWad);
  return (priceE8 * WAD) / multiplierWad;
}

/** Execution price of a sell fill (USD per token, 1e8). Rounded down. */
export function execPriceSellE8(usdcOut: bigint, rawIn: bigint): bigint {
  assertNonNegative("usdcOut", usdcOut);
  assertPositive("rawIn", rawIn);
  return (usdcOut * RAW_PRICE_TO_USDC) / rawIn;
}

/** Execution price of a buy fill (USD per token, 1e8). Rounded UP. */
export function execPriceBuyE8(usdcIn: bigint, rawOut: bigint): bigint {
  assertNonNegative("usdcIn", usdcIn);
  assertPositive("rawOut", rawOut);
  return ceilDiv(usdcIn * RAW_PRICE_TO_USDC, rawOut);
}

/** Pouch fee (L3, §9.5): ceil(base × feeBps / 10_000), in the fee token's raw units. */
export function pouchFee(base: bigint, feeBps: bigint = DEFAULT_FEE_BPS): bigint {
  assertNonNegative("base", base);
  if (feeBps < 0n || feeBps > MAX_FEE_BPS) throw new RangeError("feeBps outside 0..100");
  return ceilDiv(base * feeBps, BPS);
}

/** Sell band: px × 10_000 >= ref × (10_000 − bandBps). */
export function sellWithinBand(pxE8: bigint, refE8: bigint, bandBps: bigint): boolean {
  if (bandBps < 0n || bandBps > BPS) throw new RangeError("bandBps outside 0..10000");
  return pxE8 * BPS >= refE8 * (BPS - bandBps);
}

/** Buy band: px × 10_000 <= ref × (10_000 + bandBps). */
export function buyWithinBand(pxE8: bigint, refE8: bigint, bandBps: bigint): boolean {
  if (bandBps < 0n || bandBps > BPS) throw new RangeError("bandBps outside 0..10000");
  return pxE8 * BPS <= refE8 * (BPS + bandBps);
}

/** Signed maximum for a sell leg: ceil(neededRaw × (10_000 + toleranceBps) / 10_000). */
export function maxInWithTolerance(neededRaw: bigint, toleranceBps: bigint): bigint {
  assertNonNegative("neededRaw", neededRaw);
  assertNonNegative("toleranceBps", toleranceBps);
  return ceilDiv(neededRaw * (BPS + toleranceBps), BPS);
}

/** "You receive at least" for exact-input: quoted × (1 − slippage), rounded DOWN (R6). */
export function minOutWithSlippage(quotedOut: bigint, slippageBps: bigint): bigint {
  assertNonNegative("quotedOut", quotedOut);
  if (slippageBps < 0n || slippageBps > BPS) throw new RangeError("slippageBps outside 0..10000");
  return (quotedOut * (BPS - slippageBps)) / BPS;
}

/**
 * Parses a human decimal string ("12.5") into raw units, exactly.
 * Rejects more fractional digits than `decimals` instead of rounding (amounts to sign are never rounded silently).
 */
export function parseUnits(value: string, decimals: number): bigint {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) throw new RangeError("bad decimals");
  const m = /^(\d+)(?:\.(\d*))?$/.exec(value.trim());
  if (!m) throw new SyntaxError(`Not a non-negative decimal: "${value}"`);
  const whole = m[1] ?? "0";
  const frac = m[2] ?? "";
  if (frac.length > decimals) throw new RangeError(`More than ${decimals} decimal places: "${value}"`);
  return BigInt(whole + frac.padEnd(decimals, "0"));
}

/** Formats raw units as a decimal string with trailing zeros trimmed ("12.5"). Never rounds. */
export function formatUnits(raw: bigint, decimals: number): string {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) throw new RangeError("bad decimals");
  const neg = raw < 0n;
  const abs = neg ? -raw : raw;
  const s = abs.toString().padStart(decimals + 1, "0");
  const whole = s.slice(0, s.length - decimals);
  const frac = decimals ? s.slice(s.length - decimals).replace(/0+$/, "") : "";
  return `${neg ? "-" : ""}${whole}${frac ? `.${frac}` : ""}`;
}

/** Decimal string of raw units for JSON and TEXT columns (R1). */
export function toDecimalString(v: bigint): string {
  return v.toString(10);
}

/** Parses a decimal string of raw units from JSON or a TEXT column (R1). Rejects anything else. */
export function fromDecimalString(s: string): bigint {
  if (!/^-?\d+$/.test(s)) throw new SyntaxError(`Not an integer string: "${s}"`);
  return BigInt(s);
}
