/**
 * Runs the compiled contracts with REAL post-quantum signatures against X Layer mainnet's state and its real built-in
 * verifiers. Everything happens inside one `eth_call`, so nothing is sent, no key holds money and it costs nothing.
 * The public RPCs don't offer `eth_simulateV1`, so contracts/test/live/Batch.sol is placed, for that call only, at the
 * address of a pool that really holds the tokens. Needs `forge build` first. Run with `npm run test:live`.
 */
import { readFileSync } from "node:fs";
import {
  type Abi,
  decodeFunctionResult,
  encodeAbiParameters,
  encodeFunctionData,
  erc20Abi,
  getContractAddress,
  type Hex,
  numberToHex,
  parseAbi,
  toHex,
} from "viem";
import { beforeAll, describe, expect, it } from "vitest";
import {
  type Address,
  accountAddress,
  CASH,
  hashPayment,
  hashSale,
  hashStartRecovery,
  keyHash,
  type Payment,
  quantumAccountAbi,
  quantumAccountFactoryAbi,
  recoveryFromSeed,
  type Sale,
  STOCKS,
  signDigest,
  signerFromSeed,
  signRecoveryDigest,
} from "../../packages/shared/src/index";

const RPC = process.env.XLAYER_RPC_URL ?? "https://rpc.xlayer.tech";
const THIEF: Address = "0x0000000000000000000000000000000000e1a7e5";
const SHOP: Address = "0x0000000000000000000000000000000000540b01";
const FEES: Address = "0x0000000000000000000000000000000000fee501";

const wAAPL = STOCKS.find((s) => s.ticker === "AAPLx");
const usdgStock = STOCKS.find((s) => s.poolCash === "usdg");
if (!wAAPL || !usdgStock) throw new Error("the stocks these tests use are not configured");

const HOLDER = { stock: wAAPL.pool, usdg: usdgStock.pool } as const;

const artifact = (path: string) =>
  JSON.parse(readFileSync(new URL(`../../contracts/out/${path}`, import.meta.url), "utf8"));
const initCode = artifact("QuantumAccountFactory.sol/QuantumAccountFactory.json").bytecode.object as Hex;
const batch = artifact("Batch.sol/Batch.json") as { abi: Abi; deployedBytecode: { object: Hex } };

const signer = signerFromSeed(new Uint8Array(32).fill(7)); // test keys: public, never fund them
const recovery = recoveryFromSeed(new Uint8Array(48).fill(9));
const signerHash = keyHash(signer.publicKey);
const recoveryHash = keyHash(recovery.publicKey);

/** The factory is deployed by whichever address the batch runs at, so each holder gives its own addresses. */
function world(holder: Address) {
  const factory = getContractAddress({
    opcode: "CREATE2",
    from: holder,
    salt: numberToHex(0, { size: 32 }),
    bytecode: initCode,
  });
  const implementation = getContractAddress({ from: factory, nonce: 1n });
  return { holder, factory, account: accountAddress(factory, implementation, signerHash, recoveryHash) };
}
type World = ReturnType<typeof world>;

interface Call {
  to: Address;
  data: Hex;
}
interface Result {
  ok: boolean;
  data: Hex;
  gasUsed: bigint;
}

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const json = (await res.json()) as { result?: T; error?: { message: string } };
  if (json.error || json.result === undefined) throw new Error(`${method}: ${json.error?.message}`);
  return json.result;
}

async function simulate(w: World, calls: Call[]): Promise<Result[]> {
  const data = encodeFunctionData({ abi: batch.abi, functionName: "run", args: [initCode, calls] });
  const raw = await rpc<Hex>("eth_call", [
    { to: w.holder, data },
    "latest",
    { [w.holder]: { code: batch.deployedBytecode.object } },
  ]);
  const [made, results] = decodeFunctionResult({ abi: batch.abi, functionName: "run", data: raw }) as [
    Address,
    Result[],
  ];
  expect(made.toLowerCase()).toBe(w.factory.toLowerCase());
  return results;
}

const fund = (w: World, token: Address, amount: bigint): Call => ({
  to: token,
  data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [w.account, amount] }),
});
const balance = (token: Address, of: Address): Call => ({
  to: token,
  data: encodeFunctionData({ abi: erc20Abi, functionName: "balanceOf", args: [of] }),
});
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
  const block = await rpc<{ timestamp: Hex }>("eth_getBlockByNumber", ["latest", false]);
  deadline = BigInt(block.timestamp) + 3600n;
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
    const stock = STOCKS.find((s) => s.ticker === ticker);
    const from = STOCKS.find((s) => s.ticker === holder);
    if (!stock || !from) throw new Error("not configured");
    expect(stock.poolCash).toBe(from.poolCash);
    const w = world(from.pool);
    const cash = CASH[stock.poolCash];
    const cashFirst = cash < stock.token;

    const slot0 = await rpc<Hex>("eth_call", [{ to: stock.pool, data: "0x3850c7bd" }, "latest"]);
    const sqrt = BigInt(slot0.slice(0, 66));
    const [amount, fee] = [5_000_000n, 25_000n];
    const q = 2n ** 192n;
    const fair = cashFirst ? ((amount + fee) * sqrt * sqrt) / q : ((amount + fee) * q) / (sqrt * sqrt);

    const sale = (maxSold: bigint): Sale => ({
      stock: stock.token,
      maxSold,
      pool: stock.pool,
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
    const buy: Call = {
      to: stock.pool,
      data: encodeFunctionData({
        abi: parseAbi(["function swap(address, bool, int256, uint160, bytes) returns (int256, int256)"]),
        functionName: "swap",
        args: [
          w.account,
          cashFirst,
          -2n * fair,
          cashFirst ? 4295128740n : 1461446703485210103287273052203988822378723970341n,
          encodeAbiParameters([{ type: "address" }], [cash]),
        ],
      }),
    };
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
      balance(stock.token, w.account),
    ]);
    expect(r.map((c) => c.ok)).toEqual([true, false, false, true, true, true, true, true]);
    const [shop, fees, left, kept] = r.slice(4).map((c) => BigInt(c.data));
    expect([shop, fees, left]).toEqual([amount, fee, 0n]);
    const sold = 2n * fair - (kept ?? 0n);
    expect(sold).toBeGreaterThan(0n);
    expect(sold).toBeLessThanOrEqual(good.maxSold);
    console.log(`gas: create account and sell ${ticker}`, Number(r[3]?.gasUsed));
  });

  // Buying is the same instruction with the two sides swapped: the "stock" given up is a dollar.
  it.each([
    ["TSLAx", "AAPLx"],
    ["SPYx", "METAx"],
  ])("buys 5 dollars of %s in its real pool and keeps it", async (ticker, holder) => {
    const stock = STOCKS.find((s) => s.ticker === ticker);
    const from = STOCKS.find((s) => s.ticker === holder);
    if (!stock || !from) throw new Error("not configured");
    expect(stock.poolCash).toBe(from.poolCash);
    const w = world(from.pool);
    const cash = CASH[stock.poolCash];

    const slot0 = await rpc<Hex>("eth_call", [{ to: stock.pool, data: "0x3850c7bd" }, "latest"]);
    const sqrt = BigInt(slot0.slice(0, 66));
    const spend = 5_000_000n;
    const q = 2n ** 192n;
    const worth = cash < stock.token ? (spend * sqrt * sqrt) / q : (spend * q) / (sqrt * sqrt);
    const fee = worth / 200n;
    const amount = worth - fee;

    const purchase = (maxSold: bigint): Sale => ({
      stock: cash,
      maxSold,
      pool: stock.pool,
      cash: stock.token,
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
      balance(stock.token, w.account),
      balance(stock.token, FEES),
      balance(cash, w.account),
    ]);
    expect(r.map((c) => c.ok)).toEqual([true, false, true, true, true, true]);
    const [bought, fees, left] = r.slice(3).map((c) => BigInt(c.data));
    expect([bought, fees]).toEqual([amount, fee]);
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
