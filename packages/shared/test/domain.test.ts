import fc from "fast-check";
import { getAddress } from "viem";
import { describe, expect, it } from "vitest";
import {
  type AmountInput,
  amountValue,
  bps,
  CASH,
  calendarNeedsUpdate,
  canReceive,
  checkAddress,
  DOLLAR_POOLS,
  FACTORY_ADDRESS,
  findLookalike,
  formatLocal,
  formatNetworkFee,
  formatShares,
  formatUsd,
  formatUsdKept,
  IMPLEMENTATION_ADDRESS,
  isOwnOwnerAddress,
  multiplierWad,
  parseScanned,
  rawAmount,
  regularSessionUtc,
  STOCKS,
  sessionAt,
  speakShares,
  speakUsd,
  switchUnit,
  typeKey,
  usdcRaw,
} from "../src/index.js";

describe("3.1 types and formatting", () => {
  it("TC3.1 branded constructors refuse negatives and values above uint256", () => {
    expect(() => rawAmount(-1n)).toThrow(RangeError);
    expect(() => usdcRaw(2n ** 256n)).toThrow(RangeError);
    expect(() => bps(10_001n)).toThrow(RangeError);
    expect(rawAmount(0n)).toBe(0n);
    expect(multiplierWad(0n)).toBe(10n ** 18n); // a stored 0 reads as 1.0 (technical.md §5.5)
  });

  it("TC3.2 shares are raw × multiplier, never raw (product.md §9.4)", () => {
    expect(formatShares(9_950_000_000_000_000_000n, 1_020_000_000_000_000_000n)).toBe("10.149");
    expect(formatShares(39_193_000_000_000_000_000n, 10n ** 18n)).toBe("39.193");
    expect(formatShares(10n ** 18n, 8n * 10n ** 18n)).toBe("8");
  });

  it("TC3.3 local currency from a decimal-string rate, no floating point", () => {
    expect(formatLocal(200_000_000n, "1368.48", "NGN")).toBe("₦273,696.00");
    expect(formatLocal(1n, "0.92", "EUR")).toBe("€0.00");
    expect(() => formatLocal(1n, "1e3", "NGN")).toThrow();
  });

  it("formats dollars and network fees", () => {
    expect(formatUsd(2_475_000n)).toBe("$2.48");
    // What is kept is cut: $5.03 paid from $50 leaves $44.97, never $44.98.
    expect(formatUsdKept(44_975_000n)).toBe("$44.97");
    expect(formatUsd(1_234_567_890n)).toBe("$1,234.57");
    expect(formatNetworkFee(3_000n)).toBe("under $0.01");
    expect(formatNetworkFee(25_000n)).toBe("$0.03");
  });

  it("3.1.3 screen-reader text", () => {
    expect(speakShares(805_000_000_000_000_000n, 10n ** 18n, "AAPLx")).toBe(
      "zero point eight zero five shares of AAPL",
    );
    expect(speakShares(10n ** 18n, 10n ** 18n, "NVDAx")).toBe("one share of NVDA");
    expect(speakUsd(200_500_000n)).toBe("two hundred dollars and fifty cents");
    expect(speakUsd(-24_000_000n)).toBe("minus twenty-four dollars");
    expect(speakUsd(8_431_280_000n)).toBe("eight thousand four hundred thirty-one dollars and twenty-eight cents");
  });

  it("3.1.4 switching units clears the amount; decimals are limited per unit", () => {
    let a: AmountInput = { unit: "shares", text: "" };
    for (const k of ["1", "0", "0"]) a = typeKey(a, k);
    expect(amountValue(a)).toEqual({ unit: "shares", value: 100n * 10n ** 18n });
    const usd = switchUnit(a, "usd");
    expect(usd.text).toBe("");
    let b = usd;
    for (const k of ["1", "2", ".", "3", "4", "5"]) b = typeKey(b, k);
    expect(b.text).toBe("12.34");
    expect(amountValue(b).value).toBe(12_340_000n);
  });
});

describe("3.5 session calendar", () => {
  const at = (iso: string) => Date.parse(iso);
  it("TC3.16 Saturday 12 Dec 2026, 12:00 ET is closed", () => {
    expect(sessionAt(at("2026-12-12T17:00:00Z")).open).toBe(false);
  });
  it("TC3.17 Christmas 2026 and New Year 2027 are closed", () => {
    expect(sessionAt(at("2026-12-25T16:00:00Z"))).toEqual({ open: false, reason: "holiday" });
    expect(sessionAt(at("2027-01-01T16:00:00Z"))).toEqual({ open: false, reason: "holiday" });
  });
  it("TC3.18 Tuesday 02:00 ET is the overnight session", () => {
    expect(sessionAt(at("2026-12-15T07:00:00Z"))).toMatchObject({ open: true, kind: "overnight" });
  });
  it("TC3.19 regular open moves with daylight saving", () => {
    expect(new Date(regularSessionUtc("2027-03-12").openMs).toISOString()).toBe("2027-03-12T14:30:00.000Z");
    expect(new Date(regularSessionUtc("2027-03-15").openMs).toISOString()).toBe("2027-03-15T13:30:00.000Z");
  });
  it("weekend boundary: Friday 20:00 ET closes, Sunday 20:00 ET opens", () => {
    expect(sessionAt(at("2026-12-12T00:59:00Z")).open).toBe(true); // Fri 19:59 ET
    expect(sessionAt(at("2026-12-12T01:00:00Z")).open).toBe(false); // Fri 20:00 ET
    expect(sessionAt(at("2026-12-14T00:59:00Z")).open).toBe(false); // Sun 19:59 ET
    expect(sessionAt(at("2026-12-14T01:00:00Z"))).toMatchObject({ open: true, kind: "overnight" }); // Sun 20:00 ET
  });
  it("early close: Christmas Eve 2026 regular session ends 13:00 ET", () => {
    expect(sessionAt(at("2026-12-24T18:30:00Z"))).toMatchObject({ kind: "post" });
    expect(sessionAt(at("2026-12-24T22:30:00Z")).open).toBe(false);
  });
  it("calendar data alert fires inside six months of running out", () => {
    expect(calendarNeedsUpdate(at("2026-12-11T00:00:00Z"))).toBe(false);
    expect(calendarNeedsUpdate(at("2027-08-01T00:00:00Z"))).toBe(true);
  });
});

describe("3.8 address and link safety", () => {
  const good = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
  it("TC3.40 a mixed-case address with a wrong checksum is rejected", () => {
    expect(checkAddress(good)).toMatchObject({ ok: true, address: good.toLowerCase() });
    expect(checkAddress(good.replace("fCD", "fCd"))).toEqual({ ok: false, reason: "BAD_CHECKSUM" });
    expect(checkAddress(good.toLowerCase())).toMatchObject({ ok: true });
    expect(checkAddress("0x1234")).toEqual({ ok: false, reason: "NOT_AN_ADDRESS" });
  });
  // The pair OKX gives as its own example, and the ways it says an XKO address can be written.
  const okx = "0x70586BeEB7b7Aa2e7966DF9c8493C6CbFd75C625";
  const xko = (address: string, prefix = "XKO") => prefix + address.slice(2);
  it("R10 reads OKX Wallet's XKO style as the same 0x address", () => {
    const same = { ok: true, address: okx.toLowerCase(), checksummed: okx };
    for (const prefix of ["XKO", "xko", "Xko", "xKo"]) {
      expect(checkAddress(xko(okx, prefix)), prefix).toEqual(same);
      expect(checkAddress(xko(okx.toLowerCase(), prefix)), prefix).toEqual(same);
      expect(checkAddress(prefix + okx.slice(2).toUpperCase()), prefix).toEqual(same);
    }
    expect(checkAddress(` ${xko(okx)}\n`)).toEqual(same);
  });
  it("R10 refuses an XKO address with a typo, both prefixes, or the wrong length", () => {
    expect(checkAddress(xko(okx).replace("BeEB", "BeeB"))).toEqual({ ok: false, reason: "BAD_CHECKSUM" });
    const no = [
      `XKO${okx}`,
      `XKO0x${okx.slice(4)}`,
      `0xXKO${okx.slice(2)}`,
      xko(okx).slice(0, -1),
      `${xko(okx)}0`,
      "XKO",
      okx.slice(2),
      `XK0${okx.slice(2)}`,
      `XKO ${okx.slice(2)}`,
      `XKO${"g".repeat(40)}`,
    ];
    for (const text of no) expect(checkAddress(text), text).toEqual({ ok: false, reason: "NOT_AN_ADDRESS" });
  });
  it("R11 no token, pool, factory or empty address can be paid, however it is written", () => {
    const listed = STOCKS.flatMap((s) => [s.token, s.xStock, s.pool]);
    const others = [
      ...Object.values(CASH),
      ...DOLLAR_POOLS.map((p) => p.pool),
      FACTORY_ADDRESS,
      IMPLEMENTATION_ADDRESS,
    ];
    for (const address of [...listed, ...others, `0x${"0".repeat(40)}`]) {
      expect(canReceive(address)).toBe(false);
      expect(canReceive(getAddress(address))).toBe(false);
      expect(canReceive(xko(getAddress(address)))).toBe(false);
    }
    expect(canReceive(good)).toBe(true);
  });
  it("TC3.38 a look-alike of a saved address is flagged", () => {
    const saved = "0xabcd000000000000000000000000000000001234";
    const fake = "0xabcd999999999999999999999999999999991234";
    expect(findLookalike(fake, [saved])).toBe(saved);
    expect(findLookalike(saved, [saved])).toBeUndefined();
    expect(findLookalike(xko(fake), [saved])).toBe(saved);
    expect(findLookalike(fake, [xko(saved)])).toBe(xko(saved));
    expect(findLookalike(xko(saved), [saved])).toBeUndefined();
    expect(findLookalike(saved, [xko(saved, "xko")])).toBeUndefined();
  });
  it("TC3.39 a payment link for another network is refused", () => {
    expect(parseScanned(`ethereum:${good}@1?value=1e18`)).toMatchObject({
      kind: "refused",
      message: "This code is for another network.",
    });
    expect(parseScanned(`ethereum:${good}?value=1e18`)).toMatchObject({ kind: "refused", reason: "OTHER_NETWORK" });
  });
  it("3.8.3 Pouch request links, plain addresses and EIP-681 on X Layer", () => {
    expect(parseScanned("https://usepouch.xyz/pay/abc123XYZ")).toEqual({ kind: "request", requestId: "abc123XYZ" });
    expect(parseScanned("https://evil.example/pay/abc123XYZ")).toMatchObject({ kind: "refused", reason: "NOT_POUCH" });
    expect(parseScanned(good)).toEqual({ kind: "address", address: good.toLowerCase() });
    expect(parseScanned(xko(good))).toEqual({ kind: "address", address: good.toLowerCase() });
    expect(parseScanned(`ethereum:${xko(good)}@196`)).toEqual({ kind: "payment-link", address: good.toLowerCase() });
    expect(parseScanned(`ethereum:${xko(good)}`)).toMatchObject({ kind: "refused", reason: "OTHER_NETWORK" });
    expect(parseScanned(`XKO${good}`)).toMatchObject({ kind: "refused", reason: "UNREADABLE" });
    expect(parseScanned(`ethereum:${good}@196/transfer?address=${good}&uint256=1000000`)).toMatchObject({
      kind: "payment-link",
      rawAmount: 1_000_000n,
    });
    expect(parseScanned(`ethereum:${good}@196?value=2.014e18`)).toMatchObject({
      ethValueWei: 2_014_000_000_000_000_000n,
    });
  });
  it("TC3.41 the user's own owner EOA is not their Pouch wallet", () => {
    expect(isOwnOwnerAddress(getAddress(good), [good.toLowerCase()])).toBe(true);
  });
  it("property: checkAddress accepts every correctly checksummed address", () => {
    fc.assert(
      fc.property(fc.uint8Array({ minLength: 20, maxLength: 20 }), (bytes) => {
        const hex = `0x${Buffer.from(bytes).toString("hex")}`;
        const [plain, okxStyle] = [checkAddress(getAddress(hex)), checkAddress(xko(getAddress(hex)))];
        return plain.ok && okxStyle.ok && plain.address === hex && okxStyle.address === hex;
      }),
    );
  });
});
