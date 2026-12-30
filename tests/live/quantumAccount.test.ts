/** Paying, selling, buying and recovery on X Layer mainnet's state. How it works: batch.ts. Run: `npm run test:live`. */
import { encodeFunctionData, type Hex, numberToHex, toHex } from "viem";
import { beforeAll, describe, expect, it } from "vitest";
import {
  type Address,
  CASH,
  hashPayment,
  hashSale,
  hashStartRecovery,
  keyHash,
  type Payment,
  quantumAccountAbi,
  quantumAccountFactoryAbi,
  type Sale,
  signDigest,
  signerFromSeed,
  signRecoveryDigest,
} from "../../packages/shared/src/index";
import {
  balance,
  buyFor,
  type Call,
  FEES,
  fund,
  recovery,
  recoveryHash,
  SHOP,
  signer,
  signerHash,
  simulate,
  soon,
  stock,
  THIEF,
  type World,
  world,
  worth,
} from "./batch";

const wAAPL = stock("AAPLx");
const HOLDER = { stock: wAAPL.pool, usdg: stock("SPYx").pool } as const;

const createAndPay = (w: World, p: Payment, signature: Hex): Call => ({
  to: w.factory,
  data: encodeFunctionData({
    abi: quantumAccountFactoryAbi,
    functionName: "createAndPay",
    args: [signerHash, recoveryHash, p, toHex(signer.publicKey), signature],
  }),
});

let deadline = 0n;
const payment = (token: Address, amount: bigint, fee: bigint, nonce = 0n): Payment => ({
  token,
  to: SHOP,
  amount,
  fee,
  feeTo: FEES,
  paymentId: numberToHex(nonce + 1n, { size: 32 }),
  nonce,
  deadline,
});

beforeAll(async () => {
  deadline = await soon();
});

describe("QuantumAccount on X Layer mainnet state", () => {
  it("is paid in Apple stock before it exists, then pays a shop with an ML-DSA-65 signature", async () => {
    const w = world(HOLDER.stock);
    const amount = 10n ** 17n; // 0.1 share
    const fee = amount / 200n;
    const p = payment(wAAPL.token, amount, fee);
    const r = await simulate(w, [
      fund(w, wAAPL.token, 2n * amount),
      createAndPay(w, p, signDigest(signer, hashPayment(w.account, p))),
      balance(wAAPL.token, SHOP),
      balance(wAAPL.token, FEES),
      balance(wAAPL.token, w.account),
    ]);
    expect(r.map((c) => c.ok)).toEqual(Array(5).fill(true));
    expect(r.slice(2).map((c) => BigInt(c.data))).toEqual([amount, fee, amount - fee]);
    console.log("gas: create account and pay", Number(r[1]?.gasUsed));
  });

  it("pays in USDG, twice, and refuses a payment altered after signing", async () => {
    const w = world(HOLDER.usdg);
    const one = payment(CASH.usdg, 5_000_000n, 25_000n);
    const two = payment(CASH.usdg, 1_000_000n, 5_000n, 1n);
    const pay = (p: Payment, signature: Hex): Call => ({
      to: w.account,
      data: encodeFunctionData({
        abi: quantumAccountAbi,
        functionName: "pay",
        args: [p, toHex(signer.publicKey), signature],
      }),
    });
    const second = signDigest(signer, hashPayment(w.account, two));
    const r = await simulate(w, [
      fund(w, CASH.usdg, 10_000_000n),
      createAndPay(w, one, signDigest(signer, hashPayment(w.account, one))),
      pay({ ...two, to: THIEF }, second),
      pay({ ...two, amount: 2_000_000n }, second),
      pay(two, second),
      balance(CASH.usdg, SHOP),
    ]);
    expect(r.map((c) => c.ok)).toEqual([true, true, false, false, true, true]);
    expect(BigInt(r[5]?.data ?? "0x0")).toBe(6_000_000n);
    console.log("gas: pay from an existing account", Number(r[4]?.gasUsed));
  });

  // The batch stands in for one pool, so it buys and sells in another: one that takes the cash the first one holds.
  it.each([
    ["AAPLx", "TSLAx"],
    ["TSLAx", "AAPLx"],
    ["SPYx", "METAx"],
    ["METAx", "SPYx"],
    ["MSFTx", "SPYx"],
  ])("sells %s in its real pool to pay a shop exactly 5 dollars", async (ticker, holder) => {
    const sold = stock(ticker);
    const from = stock(holder);
    expect(sold.poolCash).toBe(from.poolCash);
    const w = world(from.pool);
    const cash = CASH[sold.poolCash];
    const [amount, fee] = [5_000_000n, 25_000n];
    const fair = await worth(sold.pool, cash, sold.token, amount + fee);

    const sale = (maxSold: bigint): Sale => ({
      stock: sold.token,
      maxSold,
      pool: sold.pool,
      cash,
      to: SHOP,
      amount,
      fee,
      feeTo: FEES,
      paymentId: numberToHex(1, { size: 32 }),
      nonce: 0n,
      deadline,
    });
    const sell = (s: Sale, signature: Hex): Call => ({
      to: w.factory,
      data: encodeFunctionData({
        abi: quantumAccountFactoryAbi,
        functionName: "createAndSell",
        args: [signerHash, recoveryHash, s, toHex(signer.publicKey), signature],
      }),
    });
    const buy = buyFor(w.account, sold.pool, cash, sold.token, 2n * fair);
    const good = sale((fair * 102n) / 100n);
    const tooTight = sale((fair * 98n) / 100n);
    const signature = signDigest(signer, hashSale(w.account, good));
    const r = await simulate(w, [
      buy,
      sell(tooTight, signDigest(signer, hashSale(w.account, tooTight))),
      sell({ ...good, to: THIEF }, signature),
      sell(good, signature),
      balance(cash, SHOP),
      balance(cash, FEES),
      balance(cash, w.account),
      balance(sold.token, w.account),
    ]);
    expect(r.map((c) => c.ok)).toEqual([true, false, false, true, true, true, true, true]);
    const [shop, fees, left, kept] = r.slice(4).map((c) => BigInt(c.data));
    expect([shop, fees, left]).toEqual([amount, fee, 0n]);
    const spent = 2n * fair - (kept ?? 0n);
    expect(spent).toBeGreaterThan(0n);
    expect(spent).toBeLessThanOrEqual(good.maxSold);
    console.log(`gas: create account and sell ${ticker}`, Number(r[3]?.gasUsed));
  });

  // Buying is the same instruction with the two sides swapped: the "stock" given up is a dollar.
  it.each([
    ["TSLAx", "AAPLx"],
    ["SPYx", "METAx"],
  ])("buys 5 dollars of %s in its real pool and keeps it", async (ticker, holder) => {
    const bought = stock(ticker);
    const from = stock(holder);
    expect(bought.poolCash).toBe(from.poolCash);
    const w = world(from.pool);
    const cash = CASH[bought.poolCash];

    const spend = 5_000_000n;
    const gross = await worth(bought.pool, cash, bought.token, spend);
    const fee = gross / 200n;
    const amount = gross - fee;

    const purchase = (maxSold: bigint): Sale => ({
      stock: cash,
      maxSold,
      pool: bought.pool,
      cash: bought.token,
      to: w.account,
      amount,
      fee,
      feeTo: FEES,
      paymentId: numberToHex(1, { size: 32 }),
      nonce: 0n,
      deadline,
    });
    const buy = (s: Sale): Call => ({
      to: w.factory,
      data: encodeFunctionData({
        abi: quantumAccountFactoryAbi,
        functionName: "createAndSell",
        args: [signerHash, recoveryHash, s, toHex(signer.publicKey), signDigest(signer, hashSale(w.account, s))],
      }),
    });
    const r = await simulate(w, [
      fund(w, cash, 2n * spend),
      buy(purchase((spend * 98n) / 100n)),
      buy(purchase((spend * 102n) / 100n)),
      balance(bought.token, w.account),
      balance(bought.token, FEES),
      balance(cash, w.account),
    ]);
    expect(r.map((c) => c.ok)).toEqual([true, false, true, true, true, true]);
    const [got, fees, left] = r.slice(3).map((c) => BigInt(c.data));
    expect([got, fees]).toEqual([amount, fee]);
    const spent = 2n * spend - (left ?? 0n);
    expect(spent).toBeGreaterThan(0n);
    expect(spent).toBeLessThanOrEqual((spend * 102n) / 100n);
    console.log(`gas: create account and buy ${ticker}`, Number(r[2]?.gasUsed));
  });

  it("starts recovery with an SLH-DSA signature and refuses the same signature for another key", async () => {
    const w = world(HOLDER.usdg);
    const newSignerHash = keyHash(signerFromSeed(new Uint8Array(32).fill(8)).publicKey);
    const signature = signRecoveryDigest(
      recovery,
      hashStartRecovery(w.account, { newSignerHash, recoveryNonce: 0n, deadline }),
    );
    const start = (hash: Hex): Call => ({
      to: w.account,
      data: encodeFunctionData({
        abi: quantumAccountAbi,
        functionName: "startRecovery",
        args: [hash, 0n, deadline, toHex(recovery.publicKey), signature],
      }),
    });
    const create: Call = {
      to: w.factory,
      data: encodeFunctionData({
        abi: quantumAccountFactoryAbi,
        functionName: "createAccount",
        args: [signerHash, recoveryHash],
      }),
    };
    const pending: Call = {
      to: w.account,
      data: encodeFunctionData({ abi: quantumAccountAbi, functionName: "pendingSignerHash" }),
    };
    const r = await simulate(w, [create, start(signerHash), start(newSignerHash), pending]);
    expect(r.map((c) => c.ok)).toEqual([true, false, true, true]);
    expect(r[3]?.data).toBe(newSignerHash);
    console.log("gas: start recovery", Number(r[2]?.gasUsed));
  });
});
