import { describe, expect, it } from "vitest";
import {
  buyWithinBand,
  ceilDiv,
  execPriceSellE8,
  formatUnits,
  fromDecimalString,
  maxInWithTolerance,
  minOutWithSlippage,
  parseUnits,
  perSharePriceE8,
  pouchFee,
  rawFromShares,
  rawNeededForUsdc,
  sellWithinBand,
  sharesFromRaw,
  valueUsdcRaw,
  WAD,
} from "../src/units.js";

const usd = (s: string) => parseUnits(s, 6);
const stock = (s: string) => parseUnits(s, 18);
const price = (s: string) => parseUnits(s, 8);

describe("technical.md §6.2 worked check", () => {
  it("1 AAPLx at $250 is $250.00", () => {
    expect(valueUsdcRaw(stock("1"), price("250"))).toBe(usd("250"));
  });
});

describe("product.md §7.3 worked example ($500 to a business, 0.5% fee)", () => {
  const ref = price("250");
  const fee = pouchFee(usd("500"));
  const needed = usd("500") + fee;

  it("fee is $2.50 and the sale must raise exactly $502.50", () => {
    expect(fee).toBe(usd("2.5"));
    expect(needed).toBe(usd("502.5"));
  });

  it("signed maximum is 2.02005 AAPLx (shown as 2.0201)", () => {
    const neededAtRef = rawNeededForUsdc(needed, ref);
    expect(neededAtRef).toBe(stock("2.01"));
    expect(maxInWithTolerance(neededAtRef, 50n)).toBe(stock("2.02005"));
  });

  it("execution at $249.40 sells 2.01483561 AAPLx (shown as 2.0149), inside a 1.5% band", () => {
    const sold = rawNeededForUsdc(needed, price("249.40"));
    expect(sold).toBe(stock("2.01483560545308741"));
    const px = execPriceSellE8(needed, sold);
    expect(sellWithinBand(px, ref, 150n)).toBe(true);
    expect(sellWithinBand(px, ref, 20n)).toBe(false); // 0.24% gap is outside a 0.2% band
  });
});

describe("product.md §3 scenarios at 0.5%", () => {
  it("Amara: $201.00 at $249.10 needs 0.80690486 AAPLx (shown 0.8069)", () => {
    expect(pouchFee(usd("200"))).toBe(usd("1"));
    expect(rawNeededForUsdc(usd("201"), price("249.10"))).toBe(stock("0.806904857486953031"));
  });

  it("Tunde: $300 delivered costs $301.50", () => {
    expect(usd("300") + pouchFee(usd("300"))).toBe(usd("301.5"));
  });

  it("stock sent as is: fee on 2.5 TSLAx is 0.0125 TSLAx", () => {
    expect(pouchFee(stock("2.5"))).toBe(stock("0.0125"));
  });

  it("Kofi: the fee on a $495 buy is exactly $2.475 (shown rounded up as $2.48)", () => {
    expect(pouchFee(usd("495"))).toBe(2_475_000n);
  });
});

describe("product.md §9.4 multiplier example", () => {
  it("swap $1,020: fee $5.10, 9.95 XYZx raw = 10.149 shares at multiplier 1.02", () => {
    const mult = (102n * WAD) / 100n;
    const fee = pouchFee(usd("1020"));
    expect(fee).toBe(usd("5.1"));
    const bought = rawNeededForUsdc(usd("1020") - fee, price("102"));
    expect(bought).toBe(stock("9.95"));
    expect(sharesFromRaw(bought, mult)).toBe(stock("10.149"));
    expect(perSharePriceE8(price("102"), mult)).toBe(price("100"));
  });
});

describe("rounding rules (R6)", () => {
  it("fees round up by at most one unit, never down", () => {
    expect(pouchFee(1n)).toBe(1n);
    expect(pouchFee(199n)).toBe(1n);
    expect(pouchFee(201n)).toBe(2n);
    expect(pouchFee(0n)).toBe(0n);
  });

  it("raw needed rounds up; value rounds down", () => {
    expect(rawNeededForUsdc(1n, price("300"))).toBe(3_333_333_334n);
    expect(valueUsdcRaw(3_333_333_333n, price("300"))).toBe(0n);
  });

  it("raw from shares rounds up so the recipient is never short", () => {
    const mult = (102n * WAD) / 100n;
    const raw = rawFromShares(stock("1"), mult);
    expect(sharesFromRaw(raw, mult) >= stock("1")).toBe(true);
  });

  it("min out rounds down", () => {
    expect(minOutWithSlippage(1001n, 50n)).toBe(995n);
  });

  it("buy band", () => {
    expect(buyWithinBand(price("251"), price("250"), 50n)).toBe(true);
    expect(buyWithinBand(price("252"), price("250"), 50n)).toBe(false);
  });

  it("ceilDiv", () => {
    expect(ceilDiv(0n, 7n)).toBe(0n);
    expect(ceilDiv(7n, 7n)).toBe(1n);
    expect(ceilDiv(8n, 7n)).toBe(2n);
  });
});

describe("guards", () => {
  it("rejects bad fee rates and non-positive prices", () => {
    expect(() => pouchFee(1n, 101n)).toThrow();
    expect(() => valueUsdcRaw(1n, 0n)).toThrow();
    expect(() => rawNeededForUsdc(1n, -1n)).toThrow();
  });

  it("parseUnits never rounds silently", () => {
    expect(() => parseUnits("1.0000001", 6)).toThrow();
    expect(() => parseUnits("-1", 6)).toThrow();
    expect(() => parseUnits("1e6", 6)).toThrow();
    expect(parseUnits("0.000001", 6)).toBe(1n);
  });

  it("formatUnits round-trips", () => {
    for (const s of ["0", "1", "0.00000001", "123.45", "100000000.5"]) {
      expect(formatUnits(parseUnits(s, 8), 8)).toBe(s);
    }
  });

  it("decimal strings only", () => {
    expect(fromDecimalString("123")).toBe(123n);
    expect(() => fromDecimalString("1.5")).toThrow();
    expect(() => fromDecimalString("1e3")).toThrow();
  });
});
