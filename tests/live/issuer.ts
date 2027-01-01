import { sessionAt } from "@app/shared";

/**
 * The issuer's price for one share, or null when it gives none while US markets are closed, as on 1 January 2027: then
 * there is nothing to compare with. No price while they are open, an error or an answer in another shape still fails.
 */
export async function issuerShareE8(ticker: string, nowMs = Date.now()): Promise<bigint | null> {
  const res = await fetch(`https://api.backed.fi/api/v2/public/assets/${ticker}/price-data`);
  if (!res.ok) throw new Error(`The issuer answered ${res.status} for ${ticker}`);
  const { quote } = (await res.json()) as { quote?: number | null };
  if (quote !== null && typeof quote !== "number") throw new Error(`The issuer's answer for ${ticker} has no quote`);
  if (quote) return BigInt(Math.round(quote * 1e8)); // r1-ok: an outside quote, for comparison only
  const session = sessionAt(nowMs);
  if (session.open) throw new Error(`The issuer gives no price for ${ticker} while US markets are open`);
  console.log(`${ticker}: not compared, the issuer gives no price (${session.reason})`);
  return null;
}
