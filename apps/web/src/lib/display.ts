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
