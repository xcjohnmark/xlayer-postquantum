import { sessionAt } from "@app/shared";

/**
 * The issuer's own price for one share, eight decimals, for comparison only. Null only while the US market is shut: on
 * weekends and holidays they answer `{"quote":null}`. A missing price while it is open is a failure.
 */
export async function issuerPriceE8(ticker: string): Promise<bigint | null> {
  const res = await fetch(`https://api.backed.fi/api/v2/public/assets/${ticker}/price-data`);
  const { quote } = (await res.json()) as { quote: number | null };
  if (quote !== null) return BigInt(Math.round(quote * 1e8)); // r1-ok: an outside quote, for comparison only
  if (sessionAt(Date.now()).open) throw new Error(`${ticker}: the market is open and the issuer gives no price`);
  return null;
}
