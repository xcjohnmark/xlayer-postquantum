/**
 * `pay` with everything Pouch lists, on X Layer mainnet's state: the three dollars, OKB, and stocks in both forms.
 * How it works: batch.ts. Run with `npm run test:live`.
 */
import { encodeFunctionData, erc4626Abi, type Hex, numberToHex, toHex } from "viem";
import { beforeAll, describe, expect, it } from "vitest";
import {
  type Address,
  CASH,
  hashPayment,
  type Payment,
  quantumAccountFactoryAbi,
  STOCKS,
  signDigest,
} from "../../packages/shared/src/index";
import {
  balance,
  type Call,
  FEES,
  fund,
  recoveryHash,
  SHOP,
  signer,
  signerHash,
  simulate,
  soon,
  stock,
  type World,
  world,
} from "./batch";

const USDC_USDT0: Address = "0xeeeb3c1f61dc3070c675c2670a3f2188a060012d";

let deadline = 0n;
beforeAll(async () => {
  deadline = await soon();
});

const firstPayment = (w: World, token: Address, amount: bigint, fee: bigint): Call => {
  const p: Payment = {
    token,
    to: SHOP,
    amount,
    fee,
    feeTo: FEES,
    paymentId: numberToHex(1, { size: 32 }),
    nonce: 0n,
    deadline,
  };
  const signature: Hex = signDigest(signer, hashPayment(w.account, p));
  return {
    to: w.factory,
    data: encodeFunctionData({
      abi: quantumAccountFactoryAbi,
      functionName: "createAndPay",
      args: [signerHash, recoveryHash, p, toHex(signer.publicKey), signature],
    }),
  };
};

describe("pay on X Layer mainnet state", () => {
  it.each([
    ["USDG", CASH.usdg, stock("SPYx").pool],
    ["USDC", CASH.usdc, stock("TSLAx").pool],
    ["USDT0", CASH.usdt0, USDC_USDT0],
    ...STOCKS.map((s) => [`wrapped ${s.ticker}`, s.token, s.pool] as const),
  ] as const)("delivers exactly the signed amount and fee in %s", async (_, token, holder) => {
    const w = world(holder);
    const [amount, fee] = [1_234_567n, 6_173n];
    const r = await simulate(w, [
      fund(w, token, amount + fee),
      firstPayment(w, token, amount, fee),
      balance(token, SHOP),
      balance(token, FEES),
      balance(token, w.account),
    ]);
    expect(r.map((c) => c.ok)).toEqual(Array(5).fill(true));
    expect(r.slice(2).map((c) => BigInt(c.data))).toEqual([amount, fee, 0n]);
  });

  // The plain form counts shares times a multiplier, so the token itself rounds. This measures by how much.
  it.each(STOCKS.map((s) => s.ticker))("delivers plain %s to within one smallest unit", async (ticker) => {
    const s = stock(ticker);
    const w = world(s.pool);
    const [amount, fee] = [123_456_789_012_345_678n, 617_283_945_061_729n];
    const redeem: Call = {
      to: s.token,
      data: encodeFunctionData({ abi: erc4626Abi, functionName: "redeem", args: [2n * amount, w.account, w.holder] }),
    };
    const r = await simulate(w, [redeem, firstPayment(w, s.xStock, amount, fee), balance(s.xStock, SHOP)]);
    expect(r.map((c) => c.ok)).toEqual([true, true, true]);
    const short = amount - BigInt(r[2]?.data ?? "0x0");
    console.log(`plain ${ticker}: signed minus received =`, short);
    expect(short).toBeGreaterThanOrEqual(0n);
    expect(short).toBeLessThanOrEqual(1n);
  });
});
