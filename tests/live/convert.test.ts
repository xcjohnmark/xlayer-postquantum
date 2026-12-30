/**
 * Wrapping, swapping and paying from several stocks, with the real wrappers and pools on X Layer mainnet's state.
 * How it works: batch.ts. Run with `npm run test:live`.
 */
import { encodeFunctionData, erc20Abi, erc4626Abi, type Hex, numberToHex, toHex } from "viem";
import { beforeAll, describe, expect, it } from "vitest";
import {
  type Address,
  CASH,
  type Conversion,
  hashConversion,
  quantumAccountAbi,
  quantumAccountFactoryAbi,
  STEP,
  STOCKS,
  type Step,
  signDigest,
} from "../../packages/shared/src/index";
import {
  balance,
  buyFor,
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
  THIEF,
  type World,
  world,
  worth,
} from "./batch";

const DOLLARS: Address = "0xbb9a35f790ea6ea9763b99e885f33bcf95860d40"; // USDG/USDC, 0.01%
const ZERO: Address = "0x0000000000000000000000000000000000000000";
const SHARE = 10n ** 18n;
const { usdc, usdg } = CASH;
const [aapl, tsla, spy, qqq] = [stock("AAPLx"), stock("TSLAx"), stock("SPYx"), stock("QQQx")];

let deadline = 0n;
beforeAll(async () => {
  deadline = await soon();
});

const step = (
  action: Step["action"],
  pool: Address,
  tokenIn: Address,
  tokenOut: Address,
  amountIn: bigint,
  amountOut: bigint,
): Step => ({ action, pool, tokenIn, tokenOut, amountIn, amountOut });

type Terms = Pick<Conversion, "steps" | "token" | "to" | "amount"> & Partial<Conversion>;
const conversion = (terms: Terms): Conversion => ({
  feeToken: terms.token,
  fee: 0n,
  feeTo: FEES,
  paymentId: numberToHex((terms.nonce ?? 0n) + 1n, { size: 32 }),
  nonce: 0n,
  deadline,
  ...terms,
});

const sign = (w: World, c: Conversion): Hex => signDigest(signer, hashConversion(w.account, c));
const run = (w: World, c: Conversion, signature = sign(w, c)): Call => ({
  to: w.account,
  data: encodeFunctionData({
    abi: quantumAccountAbi,
    functionName: "convertAndPay",
    args: [c, toHex(signer.publicKey), signature],
  }),
});
const createAndRun = (w: World, c: Conversion, signature = sign(w, c)): Call => ({
  to: w.factory,
  data: encodeFunctionData({
    abi: quantumAccountFactoryAbi,
    functionName: "createAndConvert",
    args: [signerHash, recoveryHash, c, toHex(signer.publicKey), signature],
  }),
});
const allowance = (token: Address, owner: Address, spender: Address): Call => ({
  to: token,
  data: encodeFunctionData({ abi: erc20Abi, functionName: "allowance", args: [owner, spender] }),
});
const above = (x: bigint, percent = 2n) => (x * (100n + percent)) / 100n;
const below = (x: bigint, percent = 2n) => (x * (100n - percent)) / 100n;

describe("convertAndPay on X Layer mainnet state", () => {
  // TC1.9. The batch stands in for the stock's own pool, which holds the wrapped form.
  it.each(STOCKS.map((s) => s.ticker))("unwraps %s and wraps it again, losing at most a rounding unit", async (t) => {
    const s = stock(t);
    const w = world(s.pool);
    const amount = SHARE / 7n;
    const unwrap = conversion({
      steps: [step(STEP.unwrap, ZERO, s.token, s.xStock, amount, below(amount, 1n))],
      token: s.xStock,
      to: w.account,
      amount: below(amount, 1n),
    });
    const plainHeld = (
      await simulate(w, [fund(w, s.token, amount), createAndRun(w, unwrap), balance(s.xStock, w.account)])
    ).map((c) => c.data);
    const plain = BigInt(plainHeld[2] ?? "0x0");
    expect(plain).toBeGreaterThan(0n);
    const wrap = conversion({
      steps: [step(STEP.wrap, ZERO, s.xStock, s.token, plain, amount - 2n)],
      token: s.token,
      to: w.account,
      amount: amount - 2n,
      nonce: 1n,
    });
    const r = await simulate(w, [
      fund(w, s.token, amount),
      createAndRun(w, unwrap),
      run(w, wrap),
      balance(s.token, w.account),
      balance(s.xStock, w.account),
      allowance(s.xStock, w.account, s.token),
    ]);
    expect(r.map((c) => c.ok)).toEqual(Array(6).fill(true));
    const [wrapped, left, approved] = r.slice(3).map((c) => BigInt(c.data));
    expect(amount - (wrapped ?? 0n)).toBeLessThanOrEqual(2n);
    expect(left).toBeLessThanOrEqual(2n);
    expect(approved).toBe(0n);
    console.log(`gas: wrap ${t}`, Number(r[2]?.gasUsed));
  });

  it("is paid in plain Apple stock before it exists, then pays a shop exactly 5 dollars", async () => {
    const w = world(tsla.pool);
    const [amount, fee] = [5_000_000n, 25_000n];
    const fair = await worth(aapl.pool, usdc, aapl.token, amount + fee);
    const redeem: Call = {
      to: aapl.token,
      data: encodeFunctionData({
        abi: erc4626Abi,
        functionName: "redeem",
        args: [2n * fair, w.account, w.holder],
      }),
    };
    const c = (wrapped: bigint) =>
      conversion({
        steps: [
          step(STEP.wrap, ZERO, aapl.xStock, aapl.token, wrapped, below(wrapped)),
          step(STEP.buy, aapl.pool, aapl.token, usdc, 0n, amount + fee),
        ],
        token: usdc,
        to: SHOP,
        amount,
        fee,
      });
    const good = c(above(fair, 3n));
    const signature = sign(w, good);
    const r = await simulate(w, [
      buyFor(w.holder, aapl.pool, usdc, aapl.token, 2n * fair),
      redeem,
      createAndRun(w, c(below(fair, 5n))),
      createAndRun(w, { ...good, to: THIEF }, signature),
      createAndRun(w, good, signature),
      balance(usdc, SHOP),
      balance(usdc, FEES),
      balance(usdc, w.account),
      allowance(aapl.xStock, w.account, aapl.token),
    ]);
    expect(r.map((x) => x.ok)).toEqual([true, true, false, false, true, true, true, true, true]);
    expect(r.slice(5).map((x) => BigInt(x.data))).toEqual([amount, fee, 0n, 0n]);
    console.log("gas: create account, wrap, sell and pay", Number(r[4]?.gasUsed));
  });

  // TC1.10. Apple trades against USDC and SPY against USDG, so the two dollars are swapped in the middle.
  it("pays a friend an exact amount of SPY out of Apple stock, with one fee in dollars", async () => {
    const w = world(tsla.pool);
    const dollars = 20_000_000n;
    const fee = dollars / 200n;
    const target = below(await worth(spy.pool, usdg, spy.token, dollars), 1n);
    const fair = await worth(aapl.pool, usdc, aapl.token, dollars + fee);
    const c = conversion({
      steps: [
        step(STEP.buy, aapl.pool, aapl.token, usdc, above(fair), dollars + fee),
        step(STEP.sell, DOLLARS, usdc, usdg, 0n, below(dollars, 1n)),
        step(STEP.buy, spy.pool, usdg, spy.token, 0n, target),
      ],
      token: spy.token,
      to: SHOP,
      amount: target,
      feeToken: usdc,
      fee,
    });
    const r = await simulate(w, [
      buyFor(w.account, aapl.pool, usdc, aapl.token, 2n * fair),
      createAndRun(w, c),
      balance(spy.token, SHOP),
      balance(usdc, FEES),
      balance(usdc, w.account),
      balance(usdg, w.account),
      balance(aapl.token, w.account),
    ]);
    expect(r.map((x) => x.ok)).toEqual(Array(7).fill(true));
    const [friend, fees, usdcLeft, usdgLeft, kept] = r.slice(2).map((x) => BigInt(x.data));
    expect([friend, fees, usdcLeft]).toEqual([target, fee, 0n]);
    expect(usdgLeft).toBeLessThan(dollars / 50n);
    expect(2n * fair - (kept ?? 0n)).toBeLessThanOrEqual(above(fair));
    console.log("gas: create account and swap AAPLx to SPYx, three pools", Number(r[1]?.gasUsed));
  });

  it("swaps a whole Tesla holding into Apple and leaves no dust behind", async () => {
    const w = world(qqq.pool);
    const dollars = 20_000_000n;
    const fee = dollars / 200n;
    const held = await worth(tsla.pool, usdc, tsla.token, dollars);
    const least = below(await worth(aapl.pool, usdc, aapl.token, dollars - fee));
    const c = conversion({
      steps: [
        step(STEP.sell, tsla.pool, tsla.token, usdc, held, below(dollars)),
        step(STEP.sell, aapl.pool, usdc, aapl.token, 0n, least),
      ],
      token: aapl.token,
      to: w.account,
      amount: least,
      feeToken: usdc,
      fee,
    });
    const r = await simulate(w, [
      buyFor(w.account, tsla.pool, usdc, tsla.token, held),
      createAndRun(w, c),
      balance(tsla.token, w.account),
      balance(usdc, w.account),
      balance(usdc, FEES),
      balance(aapl.token, w.account),
    ]);
    expect(r.map((x) => x.ok)).toEqual(Array(6).fill(true));
    const [old, usdcLeft, fees, got] = r.slice(2).map((x) => BigInt(x.data));
    expect([old, usdcLeft, fees]).toEqual([0n, 0n, fee]);
    expect(got).toBeGreaterThanOrEqual(least);
    console.log("gas: create account and swap TSLAx to AAPLx, two pools", Number(r[1]?.gasUsed));
  });

  // TC1.11, and the largest instruction the app needs: cash and three stocks, one plain and one in the other dollar.
  it("makes one 40 dollar payment from cash, plain Apple, QQQ and SPY", async () => {
    const w = world(tsla.pool);
    const [amount, fee, part] = [40_000_000n, 200_000n, 10_000_000n];
    const [a, q, s] = await Promise.all([
      worth(aapl.pool, usdc, aapl.token, part),
      worth(qqq.pool, usdc, qqq.token, part),
      worth(spy.pool, usdg, spy.token, above(part, 1n)),
    ]);
    const c = conversion({
      steps: [
        step(STEP.wrap, ZERO, aapl.xStock, aapl.token, above(a, 3n), above(a, 1n)),
        step(STEP.buy, aapl.pool, aapl.token, usdc, 0n, part),
        step(STEP.buy, qqq.pool, qqq.token, usdc, above(q), part),
        step(STEP.buy, spy.pool, spy.token, usdg, above(s), above(part, 1n)),
        step(STEP.buy, DOLLARS, usdg, usdc, 0n, part),
      ],
      token: usdc,
      to: SHOP,
      amount,
      fee,
    });
    const r = await simulate(w, [
      fund(w, usdc, part + fee),
      buyFor(w.holder, aapl.pool, usdc, aapl.token, 2n * a),
      {
        to: aapl.token,
        data: encodeFunctionData({ abi: erc4626Abi, functionName: "redeem", args: [2n * a, w.account, w.holder] }),
      },
      buyFor(w.account, qqq.pool, usdc, qqq.token, 2n * q),
      buyFor(w.holder, DOLLARS, usdc, usdg, 4n * part),
      buyFor(w.account, spy.pool, usdg, spy.token, 2n * s),
      createAndRun(w, { ...c, amount: amount + 1n }, sign(w, c)),
      createAndRun(w, c),
      balance(usdc, SHOP),
      balance(usdc, FEES),
      balance(usdc, w.account),
      balance(qqq.token, w.account),
      balance(spy.token, w.account),
    ]);
    expect(r.map((x) => x.ok)).toEqual([...Array(6).fill(true), false, ...Array(6).fill(true)]);
    const [shop, fees, cash, qqqLeft, spyLeft] = r.slice(8).map((x) => BigInt(x.data));
    expect([shop, fees, cash]).toEqual([amount, fee, 0n]);
    expect(2n * q - (qqqLeft ?? 0n)).toBeLessThanOrEqual(above(q));
    expect(2n * s - (spyLeft ?? 0n)).toBeLessThanOrEqual(above(s));
    console.log("gas: create account, five steps and pay", Number(r[7]?.gasUsed));
    console.log("size: that instruction's calldata in bytes", (createAndRun(w, c).data.length - 2) / 2);
  });
});
