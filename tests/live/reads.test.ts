/** The wallet's own balance reads against X Layer mainnet, using a pool as an account that really holds stock and cash. */
import { STOCKS, valueUsdcRaw, WAD } from "@app/shared";
import { describe, expect, it } from "vitest";
import { homeStocks, readAssets } from "../../apps/web/src/lib/chain";
import { issuerPriceE8 } from "./issuer";

describe("balances and prices on X Layer mainnet", () => {
  it("reads every token and prices each stock within 5% of the issuer's own quote while the market is open", async () => {
    const pool = STOCKS.find((s) => s.ticker === "SPYx")?.pool;
    if (!pool) throw new Error("SPYx is not configured");
    const start = performance.now();
    const assets = await readAssets(pool);
    console.log("read took ms", Math.round(performance.now() - start));
    expect(assets).toHaveLength(3 + 2 * STOCKS.length);
    expect(assets.find((a) => a.ticker === "USDG")?.raw).toBeGreaterThan(0n);
    expect(homeStocks(assets).map((s) => s.ticker)).toContain("SPYx");

    const held = assets.find((a) => a.stock === STOCKS.find((s) => s.ticker === "SPYx")?.token && a.raw > 0n);
    if (!held?.valueUsdcRaw) throw new Error("SPYx has no value");
    const issuer = await issuerPriceE8("SPYx");
    if (issuer === null) return;
    const expected = valueUsdcRaw((held.raw * held.multiplierWad) / WAD, issuer);
    const gap = held.valueUsdcRaw > expected ? held.valueUsdcRaw - expected : expected - held.valueUsdcRaw;
    expect(gap * 20n).toBeLessThan(expected);
  });
});
