import { CASH, hashPayment, keyHash, pouchFee, STOCKS, signDigest, signerFromSeed, WAD } from "@app/shared";
import fc from "fast-check";
import { hexToBytes } from "viem";
import { describe, expect, it } from "vitest";
import * as mlDsa from "xlayer-pqc/ml-dsa";
import { maxSendable, typedRaw, usable } from "../src/components/SendScreen";
import { type Asset, homeStocks, poolPriceE8 } from "../src/lib/chain";
import { quoteSale } from "../src/lib/sale";
import {
  createWithPassword,
  formatRecoveryCode,
  newRecovery,
  parseRecoveryCode,
  seedFromPrf,
  unlock,
} from "../src/lib/vault";

describe("key vault", () => {
  it("a password account unlocks to the same key, signs, and refuses a wrong password", async () => {
    const recovery = newRecovery();
    const account = await createWithPassword(recovery.hash, "correct horse battery");
    expect(JSON.stringify(account)).not.toContain(recovery.code.replaceAll(" ", "").toLowerCase());
    const key = await unlock(account, "correct horse battery");
    expect(keyHash(key.publicKey)).toBe(account.signerHash);
    const digest = hashPayment(account.address, {
      token: CASH.usdg,
      to: CASH.usdc,
      amount: 1n,
      fee: 1n,
      feeTo: CASH.usdc,
      paymentId: recovery.hash,
      nonce: 0n,
      deadline: 1n,
    });
    expect(mlDsa.verify(key.publicKey, hexToBytes(digest), hexToBytes(signDigest(key, digest)))).toBe(true);
    await expect(unlock(account, "wrong password!")).rejects.toMatchObject({ code: "WRONG_PASSWORD" });
  });

  it("the passkey secret always gives the same key, and never is the key", async () => {
    const prf = new Uint8Array(32).fill(5);
    const seed = await seedFromPrf(prf);
    expect(seed).toEqual(await seedFromPrf(prf));
    expect(seed).not.toEqual(prf);
    expect(signerFromSeed(seed).publicKey).toHaveLength(1952);
  });

  it("recovery codes survive being typed back", () => {
    const seed = new Uint8Array(48).map((_, i) => i * 5);
    const code = formatRecoveryCode(seed);
    expect(code.split(" ")).toHaveLength(24);
    expect(parseRecoveryCode(` ${code.toLowerCase()}\n`)).toEqual(seed);
    expect(parseRecoveryCode(code.slice(1))).toBeNull();
  });
});

describe("amounts to send", () => {
  it("property: the maximum plus its fee fits the balance, and one more unit doesn't", () => {
    fc.assert(
      fc.property(fc.bigInt({ min: 0n, max: 10n ** 24n }), (raw) => {
        const max = maxSendable(raw);
        return (max === 0n || max + pouchFee(max) <= raw) && max + 1n + pouchFee(max + 1n) > raw;
      }),
    );
  });

  it("cash is typed in dollars; wrapped shares convert by their multiplier, rounded up", () => {
    expect(typedRaw({ unit: "usd", text: "12.34" }, { kind: "cash", multiplierWad: WAD })).toBe(12_340_000n);
    expect(typedRaw({ unit: "shares", text: "1.5" }, { kind: "stock", multiplierWad: WAD })).toBe(15n * 10n ** 17n);
    expect(typedRaw({ unit: "shares", text: "1" }, { kind: "stock", multiplierWad: 3n * WAD })).toBe(
      333333333333333334n,
    );
  });
});

describe("selling stock", () => {
  const ok = { total: 100_500_000n, held: WAD, shareE8: 250_00000000n, multiplierWad: WAD, poolE8: 250_00000000n };
  it("sells just enough, and signs at most 1% above the issuer's price", () => {
    expect(quoteSale(ok)).toEqual({ about: 402n * 10n ** 15n, maxSold: 40602n * 10n ** 13n });
  });
  it("a cheaper pool can't raise the signed maximum", () => {
    const moved = quoteSale({ ...ok, poolE8: 246_00000000n });
    expect(moved.maxSold).toBe(quoteSale(ok).maxSold);
    expect(moved.about).toBeGreaterThan(quoteSale(ok).about);
  });
  it("refuses when the two prices disagree, one is missing, or there isn't enough stock", () => {
    const code = (over: object) => {
      try {
        quoteSale({ ...ok, ...over });
      } catch (e) {
        return (e as { code: string }).code;
      }
    };
    expect(code({ poolE8: 244_00000000n })).toBe("PRICE_GAP_TOO_WIDE");
    expect(code({ poolE8: 256_00000000n })).toBe("PRICE_GAP_TOO_WIDE");
    expect(code({ poolE8: null })).toBe("UNPRICED");
    expect(code({ shareE8: 0n })).toBe("UNPRICED");
    expect(code({ held: 4n * 10n ** 17n })).toBe("INSUFFICIENT_SPENDABLE");
  });
  it("never lets more leave than is held, and counts shares per wrapped token", () => {
    expect(quoteSale({ ...ok, held: 403n * 10n ** 15n }).maxSold).toBe(403n * 10n ** 15n);
    expect(quoteSale({ ...ok, multiplierWad: 2n * WAD, poolE8: 500_00000000n }).about).toBe(201n * 10n ** 15n);
  });
  it("offers only what each screen can use", () => {
    const a = { raw: 1n, kind: "stock" } as Asset;
    expect([usable("/pay", a), usable("/send", a), usable("/sell", a)]).toEqual([false, true, false]);
    expect(usable("/pay", { ...a, note: "wrapped" })).toBe(true);
    expect(usable("/sell", { ...a, kind: "cash" })).toBe(false);
  });
});

describe("prices and balances shown", () => {
  it("reads a pool either way round: $250 a share", () => {
    const low = "0x0000000000000000000000000000000000000001";
    const high = "0x0000000000000000000000000000000000000002";
    // stock is token0: price = 250e6 / 1e18, so sqrt = sqrt(2.5e-10) × 2^96
    const asToken0 = (2n ** 96n * 158113883n) / 10n ** 13n;
    const asToken1 = 2n ** 192n / asToken0;
    for (const p of [poolPriceE8(asToken0, low, high), poolPriceE8(asToken1, high, low)]) {
      expect(p).toBeGreaterThan(249_99000000n);
      expect(p).toBeLessThan(250_01000000n);
    }
    expect(poolPriceE8(0n, low, high)).toBeNull();
  });

  it("adds the plain and wrapped forms of a stock, and shows no value when one has no price", () => {
    const s = STOCKS[0];
    if (!s) throw new Error("no stocks");
    const asset = (over: Partial<Asset>): Asset => ({
      token: s.token,
      kind: "stock",
      ticker: s.ticker,
      stock: s.token,
      raw: WAD,
      multiplierWad: WAD,
      valueUsdcRaw: 100_000_000n,
      ...over,
    });
    const both = [asset({}), asset({ token: s.xStock, multiplierWad: 2n * WAD, valueUsdcRaw: 200_000_000n })];
    expect(homeStocks(both)).toEqual([
      { token: s.token, ticker: s.ticker, sharesAmount: 3n * WAD, valueUsdcRaw: 300_000_000n },
    ]);
    expect(homeStocks([asset({ valueUsdcRaw: null })])[0]?.valueUsdcRaw).toBeNull();
    expect(homeStocks([asset({ raw: 0n })])).toEqual([]);
  });
});
