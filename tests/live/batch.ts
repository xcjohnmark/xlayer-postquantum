/**
 * The plumbing of the live tests: runs a list of calls against X Layer mainnet's state inside one `eth_call`, with the
 * compiled contracts and REAL post-quantum signatures. Nothing is sent, no key holds money and it costs nothing.
 * The public RPCs don't offer `eth_simulateV1`, so contracts/test/live/Batch.sol is placed, for that call only, at the
 * address of a pool that really holds the tokens. Needs `forge build` first.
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
} from "viem";
import { expect } from "vitest";
import {
  type Address,
  accountAddress,
  keyHash,
  recoveryFromSeed,
  STOCKS,
  type StockConfig,
  signerFromSeed,
} from "../../packages/shared/src/index";

const RPC = process.env.XLAYER_RPC_URL ?? "https://rpc.xlayer.tech";
export const THIEF: Address = "0x0000000000000000000000000000000000e1a7e5";
export const SHOP: Address = "0x0000000000000000000000000000000000540b01";
export const FEES: Address = "0x0000000000000000000000000000000000fee501";

export function stock(ticker: string): StockConfig {
  const found = STOCKS.find((s) => s.ticker === ticker);
  if (!found) throw new Error(`${ticker} is not configured`);
  return found;
}

const artifact = (path: string) =>
  JSON.parse(readFileSync(new URL(`../../contracts/out/${path}`, import.meta.url), "utf8"));
const initCode = artifact("QuantumAccountFactory.sol/QuantumAccountFactory.json").bytecode.object as Hex;
const batch = artifact("Batch.sol/Batch.json") as { abi: Abi; deployedBytecode: { object: Hex } };

export const signer = signerFromSeed(new Uint8Array(32).fill(7)); // test keys: public, never fund them
export const recovery = recoveryFromSeed(new Uint8Array(48).fill(9));
export const signerHash = keyHash(signer.publicKey);
export const recoveryHash = keyHash(recovery.publicKey);

/** The factory is deployed by whichever address the batch runs at, so each holder gives its own addresses. */
export function world(holder: Address) {
  const factory = getContractAddress({
    opcode: "CREATE2",
    from: holder,
    salt: numberToHex(0, { size: 32 }),
    bytecode: initCode,
  });
  const implementation = getContractAddress({ from: factory, nonce: 1n });
  return { holder, factory, account: accountAddress(factory, implementation, signerHash, recoveryHash) };
}
export type World = ReturnType<typeof world>;

export interface Call {
  to: Address;
  data: Hex;
}
export interface Result {
  ok: boolean;
  data: Hex;
  gasUsed: bigint;
}

export async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const json = (await res.json()) as { result?: T; error?: { message: string } };
  if (json.error || json.result === undefined) throw new Error(`${method}: ${json.error?.message}`);
  return json.result;
}

export async function simulate(w: World, calls: Call[]): Promise<Result[]> {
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

export const fund = (w: World, token: Address, amount: bigint): Call => ({
  to: token,
  data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [w.account, amount] }),
});
export const balance = (token: Address, of: Address): Call => ({
  to: token,
  data: encodeFunctionData({ abi: erc20Abi, functionName: "balanceOf", args: [of] }),
});

/** What `amount` of one token is worth in the other at the pool's price right now, before its fee. */
export async function worth(pool: Address, tokenIn: Address, tokenOut: Address, amount: bigint): Promise<bigint> {
  const slot0 = await rpc<Hex>("eth_call", [{ to: pool, data: "0x3850c7bd" }, "latest"]);
  const sqrt = BigInt(slot0.slice(0, 66));
  const q = 2n ** 192n;
  return tokenIn < tokenOut ? (amount * sqrt * sqrt) / q : (amount * q) / (sqrt * sqrt);
}

/** The batch buys exactly `amount` of `tokenOut` in a real pool with the `tokenIn` it holds, for `to`. */
export const buyFor = (to: Address, pool: Address, tokenIn: Address, tokenOut: Address, amount: bigint): Call => ({
  to: pool,
  data: encodeFunctionData({
    abi: parseAbi(["function swap(address, bool, int256, uint160, bytes) returns (int256, int256)"]),
    functionName: "swap",
    args: [
      to,
      tokenIn < tokenOut,
      -amount,
      tokenIn < tokenOut ? 4295128740n : 1461446703485210103287273052203988822378723970341n,
      encodeAbiParameters([{ type: "address" }], [tokenIn]),
    ],
  }),
});

export async function soon(): Promise<bigint> {
  const block = await rpc<{ timestamp: Hex }>("eth_getBlockByNumber", ["latest", false]);
  return BigInt(block.timestamp) + 3600n;
}
