import { getAddress } from "viem";

/** "AAPLx" → "AAPL": tickers show without the tokenized-stock suffix (product.md §5.7). */
export const displayTicker = (ticker: string) => ticker.replace(/x$/, "");

/**
 * An address for display (R10): checksummed, with its first four and last four characters marked so people compare
 * the parts that matter (brand.md decision: `@chidi 0x41c9…3e7A`). `null` when the input isn't an address.
 */
export function addressParts(address: string): { start: string; middle: string; end: string; full: string } | null {
  let full: string;
  try {
    full = getAddress(address);
  } catch {
    return null;
  }
  return { start: full.slice(0, 6), middle: full.slice(6, -4), end: full.slice(-4), full };
}

/**
 * One of the eight user-avatar hues (brand.md §7.4), stable for a name or address. A small string hash, not an
 * amount; the hues carry no meaning.
 */
export function avatarHue(seed: string): 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 {
  let h = 0;
  for (const ch of seed.toLowerCase()) h = (h * 31 + (ch.codePointAt(0) ?? 0)) % 9973;
  return ((h % 8) + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
}
