import { CASH, hashPayment, keyHash, pouchFee, STOCKS, signDigest, signerFromSeed, WAD } from "@app/shared";
import fc from "fast-check";
import { hexToBytes } from "viem";
import { beforeAll, describe, expect, it } from "vitest";
import * as mlDsa from "xlayer-pqc/ml-dsa";
import { matchKit, progress } from "../src/components/RecoverScreen";
import { keyAlert } from "../src/components/SecurityScreen";
import { type Asset, homeStocks, poolPriceE8 } from "../src/lib/chain";
import { maxSendable, recipientError, typedRaw, usable } from "../src/lib/paying";
import { quoteSale } from "../src/lib/sale";
import {
  createWithPassword,
  formatRecoveryCode,
  newKeyFor,
  newRecovery,
  parseRecoveryCode,
  parseRecoveryKit,
  type Recovery,
  recoveryFile,
  seedFromPrf,
  unlock,
} from "../src/lib/vault";

const ZERO = `0x${"00".repeat(32)}` as const;

describe("key vault", () => {
  it("a password account unlocks to the same key, signs, and refuses a wrong password", async () => {
    const recovery = await newRecovery();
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

describe("recovery", () => {
  let recovery: Recovery;
  beforeAll(async () => {
    recovery = await newRecovery();
  });
  const file = async () => {
    const account = await createWithPassword(recovery.hash, "correct horse battery");
    return { account, text: recoveryFile(account, recovery.code) };
  };
  const problem = (work: Promise<unknown>) =>
    work.then(
      () => undefined,
      (e: Error) => e.message,
    );

  it("reads the whole saved file, or a code typed by hand", async () => {
    const { account, text } = await file();
    const seed = parseRecoveryCode(recovery.code);
    expect(parseRecoveryKit(text)).toEqual({ seed, address: account.address, signerHash: account.signerHash });
    expect(parseRecoveryKit(text.replaceAll("\n", "\r\n")).seed).toEqual(seed);
    expect(parseRecoveryKit(recovery.code.toLowerCase().replaceAll(" ", "\n"))).toEqual({
      seed,
      address: null,
      signerHash: null,
    });
    const xko = text.replace(account.address, `XKO${account.address.slice(2)}`);
    expect(xko).not.toBe(text);
    expect(parseRecoveryKit(xko)).toEqual({ seed, address: account.address, signerHash: account.signerHash });
    expect(parseRecoveryKit(recovery.code.slice(5)).seed).toBeNull();
    expect(parseRecoveryKit("").seed).toBeNull();
  });

  it("accepts only the code that belongs to the account, whether or not it is onchain yet", async () => {
    const { account, text } = await file();
    const kit = parseRecoveryKit(text);
    expect(await matchKit(kit, { recoveryHash: recovery.hash })).toMatchObject({ lostSignerHash: null });
    expect(await matchKit(kit, null)).toMatchObject({ address: account.address, lostSignerHash: account.signerHash });
    expect(await problem(matchKit(kit, { recoveryHash: account.signerHash }))).toMatch("doesn't belong");
    expect(await problem(matchKit({ ...kit, address: CASH.usdc }, null))).toMatch("doesn't belong");
    expect(await problem(matchKit({ ...kit, signerHash: null }, null))).toMatch("key ID");
  });

  it("follows a recovery by what the account says, and warns the owner about it", async () => {
    const { account } = await file();
    const next = await newKeyFor(account.address, recovery.hash, "another long password");
    expect(next).toMatchObject({ address: account.address, recoveryHash: recovery.hash });
    const keys = {
      signerHash: account.signerHash,
      recoveryHash: recovery.hash,
      nonce: 0n,
      recoveryNonce: 1n,
      pendingSignerHash: next.signerHash,
      recoveryReadyAt: 1_000n,
      chainTime: 999n,
    };
    const idle = { ...keys, pendingSignerHash: ZERO, recoveryReadyAt: 0n };
    expect(progress(next, keys)).toBe("waiting");
    expect(progress(next, { ...keys, chainTime: 1_000n })).toBe("ready");
    expect(progress(next, idle)).toBe("none");
    expect(progress(next, null)).toBe("none");
    expect(progress(next, { ...idle, signerHash: next.signerHash })).toBe("done");
    expect(keyAlert(account, keys)).toBe("recovering");
    expect(keyAlert(account, idle)).toBeNull();
    expect(keyAlert(account, null)).toBeNull();
    expect(keyAlert(account, { ...idle, signerHash: next.signerHash })).toBe("replaced");
    expect(keyHash((await unlock(next, "another long password")).publicKey)).toBe(next.signerHash);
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
    expect(code({ feedE8: 250_00000000n })).toBeUndefined();
    expect(code({ feedE8: null })).toBe("UNPRICED");
    expect(code({ feedE8: 256_00000000n })).toBe("PRICE_GAP_TOO_WIDE");
    expect(code({ held: 4n * 10n ** 17n })).toBe("INSUFFICIENT_SPENDABLE");
  });
  it("never lets more leave than is held, and counts shares per wrapped token", () => {
    expect(quoteSale({ ...ok, held: 403n * 10n ** 15n }).maxSold).toBe(403n * 10n ** 15n);
    expect(quoteSale({ ...ok, multiplierWad: 2n * WAD, poolE8: 500_00000000n }).about).toBe(201n * 10n ** 15n);
  });
  it("won't pay an address that would swallow the money (R11)", () => {
    const me = "0x00000000000000000000000000000000000000aa";
    expect(recipientError("0x0000000000000000000000000000000000540b01", me)).toBeUndefined();
    expect(recipientError(me, me)).toContain("your own");
    expect(recipientError("0x12", me)).toContain("isn't an X Layer address");
    for (const bad of [CASH.usdc, STOCKS[0]?.pool as string])
      expect(recipientError(bad, me)).toContain("would be lost");
  });
  it("offers only what each screen can use", () => {
    const a = { raw: WAD, kind: "stock" } as Asset;
    expect([usable("/pay", a), usable("/send", a), usable("/sell", a)]).toEqual([true, true, true]);
    expect(usable("/pay", { ...a, raw: 1_572_849_529n })).toBe(false); // would be listed as "0 AAPL"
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
      { token: s.token, ticker: s.ticker, sharesAmount: 3n * WAD, valueUsdcRaw: 300_000_000n, shareE8: null },
    ]);
    expect(homeStocks([asset({ valueUsdcRaw: null })])[0]?.valueUsdcRaw).toBeNull();
    expect(homeStocks([asset({ raw: 0n })])).toEqual([]);
  });
});
