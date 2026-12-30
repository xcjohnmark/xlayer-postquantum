/**
 * The wallet's own plans (apps/web/src/lib/convert.ts), carried out by the compiled contract with the real wrappers and
 * pools on X Layer mainnet's state, and judged by the relayer's rules. How it works: batch.ts.
 * The issuer's price stands in as the pool's own: this checks that the plans work, not that the two prices agree.
 */
import { encodeFunctionData, erc4626Abi, numberToHex, toHex } from "viem";
import { beforeAll, describe, expect, it } from "vitest";
import { type Asset, poolPriceE8 } from "../../apps/web/src/lib/chain";
import { inOrder, planPayment, planSwap, type Quote } from "../../apps/web/src/lib/convert";
import {
  type Address,
  CASH,
  type Conversion,
  DOLLAR_POOLS,
  feeDue,
  hashConversion,
  pouchFee,
  quantumAccountFactoryAbi,
  type StockConfig,
  signDigest,
  stepAllowed,
  stepsFair,
  valueUsdcRaw,
  WAD,
} from "../../packages/shared/src/index";
import {
  balance,
  buyFor,
  type Call,
  FEES,
  fund,
  recoveryHash,
  rpc,
  SHOP,
  signer,
  signerHash,
  simulate,
  soon,
  stock,
  type World,
  world,
  worth,
} from "./batch";

const [aapl, tsla, spy, qqq] = [stock("AAPLx"), stock("TSLAx"), stock("SPYx"), stock("QQQx")];
let deadline = 0n;
beforeAll(async () => {
  deadline = await soon();
});

async function quote(s: StockConfig): Promise<Quote> {
  const ask = (to: Address, data: string) => rpc<`0x${string}`>("eth_call", [{ to, data }, "latest"]);
  const rate = encodeFunctionData({ abi: erc4626Abi, functionName: "convertToAssets", args: [WAD] });
  const [slot0, multiplier] = await Promise.all([ask(s.pool, "0x3850c7bd"), ask(s.token, rate)]);
  const multiplierWad = BigInt(multiplier);
  const poolE8 = poolPriceE8(BigInt(slot0.slice(0, 66)), s.token, CASH[s.poolCash]) as bigint;
  return { shareE8: (poolE8 * WAD) / multiplierWad, multiplierWad, poolE8 };
}
const quotesFor = async (...stocks: StockConfig[]) =>
  new Map(await Promise.all(stocks.map(async (s) => [s.token, await quote(s)] as const)));

const holding = (s: StockConfig, token: Address, raw: bigint, q: Quote): Asset => {
  const wrapped = token === s.token ? raw : (raw * WAD) / q.multiplierWad;
  const value = valueUsdcRaw(wrapped, q.poolE8 as bigint);
  return { token, kind: "stock", ticker: s.ticker, stock: s.token, raw, multiplierWad: WAD, valueUsdcRaw: value };
};
const run = (w: World, c: Conversion): Call => ({
  to: w.factory,
  data: encodeFunctionData({
    abi: quantumAccountFactoryAbi,
    functionName: "createAndConvert",
    args: [signerHash, recoveryHash, c, toHex(signer.publicKey), signDigest(signer, hashConversion(w.account, c))],
  }),
});
const rest = () => ({ feeTo: FEES, paymentId: numberToHex(1, { size: 32 }), nonce: 0n, deadline });
const redeem = (w: World, s: StockConfig, raw: bigint): Call => ({
  to: s.token,
  data: encodeFunctionData({ abi: erc4626Abi, functionName: "redeem", args: [raw, w.account, w.holder] }),
});

describe("the wallet's plans on X Layer mainnet state", () => {
  it("the pools between dollars are what the list says", async () => {
    for (const { pool, pair } of DOLLAR_POOLS) {
      const [t0, t1] = await Promise.all(
        ["0x0dfe1681", "0xd21220a7"].map((data) => rpc<string>("eth_call", [{ to: pool, data }, "latest"])),
      );
      expect([t0, t1].map((t) => `0x${t?.slice(-40)}`).sort()).toEqual([CASH[pair[0]], CASH[pair[1]]].sort());
    }
  });

  it("pays a shop exactly 35 dollars from cash, plain Apple and SPY", async () => {
    const w = world(tsla.pool);
    const quotes = await quotesFor(aapl, spy);
    const [amount, part] = [35_000_000n, 10_000_000n];
    const fee = pouchFee(amount);
    const a = await worth(aapl.pool, CASH.usdc, aapl.token, part);
    const s = await worth(spy.pool, CASH.usdg, spy.token, 2n * part);
    const [qa, qs] = [quotes.get(aapl.token), quotes.get(spy.token)] as [Quote, Quote];
    const plain = (a * qa.multiplierWad) / WAD - 2n;
    const cash: Asset = {
      token: CASH.usdc,
      kind: "cash",
      ticker: "USDC",
      raw: part,
      multiplierWad: WAD,
      valueUsdcRaw: part,
    };
    const sources = inOrder([cash, holding(aapl, aapl.xStock, plain, qa), holding(spy, spy.token, s, qs)]);
    const { steps, given } = planPayment({ sources, cash: CASH.usdc, total: amount + fee, quotes });
    const c = { steps, token: CASH.usdc, to: SHOP, amount, feeToken: CASH.usdc, fee, ...rest() };
    expect(steps.every(stepAllowed) && stepsFair(c, quotes as never)).toBe(true);
    const r = await simulate(w, [
      fund(w, CASH.usdc, part),
      buyFor(w.holder, aapl.pool, CASH.usdc, aapl.token, a),
      redeem(w, aapl, a),
      buyFor(w.holder, DOLLAR_POOLS[0].pool, CASH.usdc, CASH.usdg, 3n * part),
      buyFor(w.account, spy.pool, CASH.usdg, spy.token, s),
      run(w, c),
      balance(CASH.usdc, SHOP),
      balance(CASH.usdc, FEES),
    ]);
    expect(r.map((x) => x.ok)).toEqual(Array(8).fill(true));
    expect(r.slice(6).map((x) => BigInt(x.data))).toEqual([amount, fee]);
    expect(given.length).toBe(3);
  });

  it.each([
    ["Tesla into Apple, in one dollar", tsla, aapl, false, qqq],
    ["plain Apple into SPY, across two dollars", aapl, spy, true, tsla],
  ] as const)("swaps %s, for at least what was signed", async (_, from, to, isPlain, bank) => {
    const w = world(bank.pool);
    const quotes = await quotesFor(from, to);
    const wrapped = await worth(from.pool, CASH.usdc, from.token, 20_000_000n);
    const rate = (quotes.get(from.token) as Quote).multiplierWad;
    const raw = isPlain ? (wrapped * rate) / WAD - 2n : wrapped;
    const token = isPlain ? from.xStock : from.token;
    const p = planSwap({ from: { token, stock: from.token }, raw, to: to.token, quotes });
    const { steps, feeToken, fee } = p;
    const c = { steps, token: to.token, to: w.account, amount: p.least, feeToken, fee, ...rest() };
    expect(steps.every(stepAllowed) && stepsFair(c, quotes as never)).toBe(true);
    expect(fee).toBeGreaterThanOrEqual(feeDue(c, w.account) as bigint);
    const r = await simulate(w, [
      buyFor(isPlain ? w.holder : w.account, from.pool, CASH.usdc, from.token, wrapped),
      ...(isPlain ? [redeem(w, from, wrapped)] : [balance(token, w.account)]),
      run(w, c),
      balance(to.token, w.account),
      balance(token, w.account),
      balance(feeToken, FEES),
    ]);
    expect(r.map((x) => x.ok)).toEqual(Array(6).fill(true));
    const [got, left, fees] = r.slice(3).map((x) => BigInt(x.data)) as [bigint, bigint, bigint];
    expect(got).toBeGreaterThanOrEqual(p.least);
    // The estimate shown before signing is within 0.2% of what arrives.
    expect((got > p.about ? got - p.about : p.about - got) * 500n).toBeLessThanOrEqual(p.about);
    expect(left).toBeLessThanOrEqual(2n);
    expect(fees).toBe(fee);
  });

  it.each([
    ["Apple with USDC", aapl, CASH.usdc, tsla],
    ["SPY, which trades in USDG, with USDC", spy, CASH.usdc, tsla],
    ["Apple, which trades in USDC, with USDG", aapl, CASH.usdg, tsla],
  ] as const)("buys %s, for exactly the dollars chosen", async (_, to, cash, bank) => {
    const w = world(bank.pool);
    const quotes = await quotesFor(to);
    const raw = 20_000_000n;
    const p = planSwap({ from: { token: cash }, raw, to: to.token, quotes });
    const { steps, feeToken, fee } = p;
    const c = { steps, token: to.token, to: w.account, amount: p.least, feeToken, fee, ...rest() };
    expect(steps.every(stepAllowed) && stepsFair(c, quotes as never)).toBe(true);
    expect(fee).toBeGreaterThanOrEqual(feeDue(c, w.account) as bigint);
    const r = await simulate(w, [
      cash === CASH.usdc ? fund(w, CASH.usdc, raw) : buyFor(w.account, DOLLAR_POOLS[0].pool, CASH.usdc, CASH.usdg, raw),
      run(w, c),
      balance(to.token, w.account),
      balance(cash, w.account),
      balance(to.token, FEES),
    ]);
    expect(r.map((x) => x.ok)).toEqual(Array(5).fill(true));
    const [got, left, fees] = r.slice(2).map((x) => BigInt(x.data)) as [bigint, bigint, bigint];
    expect(got).toBeGreaterThanOrEqual(p.least);
    expect((got > p.about ? got - p.about : p.about - got) * 500n).toBeLessThanOrEqual(p.about);
    expect([left, fees]).toEqual([0n, fee]);
  });
});
