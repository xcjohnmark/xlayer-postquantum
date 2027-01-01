/**
 * Past prices and balances, read from X Layer itself (technical.md §12.9). Its nodes keep every past state, so one call
 * at an old block answers what everything cost and what the account held then. Kept in memory only, never stored or sent.
 */

import { type Address, CASH, LISTED_TOKENS, MULTICALL3, STOCKS, WAD } from "@app/shared";
import { decodeFunctionResult, encodeFunctionData, erc20Abi, type Hex, multicall3Abi, parseAbi } from "viem";
import { client, poolPriceE8 } from "./chain";
import type { RangeKey } from "./chartWords";
import type { Moment } from "./worth";

/** Steps in a range, so 97 moments. The first pass reads every fourth. */
export const STEPS = 96n;
const COARSE = 4;
const PARALLEL = 16;
/** Stay a moment behind the newest block, which not every node behind the address has yet. */
const BEHIND = 2n;
const DAY = 86_400n;
/** X Layer makes a block every second, so a length of time is a number of blocks. */
const SPAN = { "1D": DAY, "4D": 4n * DAY, "1W": 7n * DAY, "1M": 30n * DAY } as const;
/** "All" keeps to steps of a quarter of an hour, so that opening it again asks for little. */
const GRID = 900n;

/**
 * The blocks to read: fixed multiples of the step, then the newest. Fixed, so that a refresh or another range asks only
 * for what hasn't been read.
 */
export function blocksFor(range: RangeKey, head: bigint, start = 0n): bigint[] {
  let step = range === "All" ? ((head - start) / STEPS / GRID + 1n) * GRID : SPAN[range] / STEPS;
  if (step < 1n) step = 1n;
  const last = ((head - 1n) / step) * step;
  const out: bigint[] = [];
  for (let b = last; b >= start && out.length < 96 && b > 0n; b -= step) out.push(b);
  return [...out.reverse(), head];
}

const poolAbi = parseAbi([
  "function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 a, uint16 b, uint16 c, uint8 d, bool e)",
]);
const vaultAbi = parseAbi(["function convertToAssets(uint256 shares) view returns (uint256)"]);
const timeAbi = parseAbi(["function getCurrentBlockTimestamp() view returns (uint256)"]);

const slot0 = encodeFunctionData({ abi: poolAbi, functionName: "slot0" });
const oneWrapped = encodeFunctionData({ abi: vaultAbi, functionName: "convertToAssets", args: [WAD] });
const blockTime = encodeFunctionData({ abi: timeAbi, functionName: "getCurrentBlockTimestamp" });

/** At most this many questions at once, across every chart: a public node refuses more. */
let running = 0;
const waiting: (() => void)[] = [];
async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (running >= PARALLEL) await new Promise<void>((go) => waiting.push(go));
  running += 1;
  try {
    return await work();
  } finally {
    running -= 1;
    waiting.shift()?.();
  }
}

/** Everything at one block, in one call, so that nothing in it can disagree. */
export async function readMoment(account: Address | undefined, blockNumber: bigint): Promise<Moment> {
  const balance = account && encodeFunctionData({ abi: erc20Abi, functionName: "balanceOf", args: [account] });
  const ask = (target: Address, callData: Hex) => ({ target, allowFailure: true, callData });
  const out = await inTurn(() =>
    client.readContract({
      address: MULTICALL3,
      abi: multicall3Abi,
      functionName: "aggregate3",
      args: [
        [
          ask(MULTICALL3, blockTime),
          ...STOCKS.map((s) => ask(s.pool, slot0)),
          ...STOCKS.map((s) => ask(s.token, oneWrapped)),
          ...(balance ? LISTED_TOKENS.map((t) => ask(t, balance)) : []),
        ],
      ],
      blockNumber,
    }),
  );
  const word = (i: number) => {
    const r = out[i];
    return r?.success && r.returnData !== "0x" ? BigInt(r.returnData.slice(0, 66)) : null;
  };
  const n = STOCKS.length;
  return {
    block: blockNumber,
    time: Number(word(0) ?? 0n), // r1-ok: a time
    priceE8: STOCKS.map((s, i) => {
      const r = out[1 + i];
      // A pool that didn't exist yet answers nothing.
      if (!r?.success || r.returnData === "0x") return null;
      const [sqrt] = decodeFunctionResult({ abi: poolAbi, functionName: "slot0", data: r.returnData });
      return poolPriceE8(sqrt, s.token, CASH[s.poolCash]);
    }),
    rateWad: STOCKS.map((_, i) => word(1 + n + i) || WAD),
    held: LISTED_TOKENS.map((_, i) => (balance ? (word(1 + 2 * n + i) ?? 0n) : 0n)),
  };
}

const known = new Map<string, Promise<Moment>>();
function moment(account: Address | undefined, block: bigint): Promise<Moment> {
  const key = `${account ?? ""}:${block}`;
  const had = known.get(key);
  if (had) return had;
  const read = readMoment(account, block);
  known.set(key, read);
  // A question that failed can be asked again.
  read.catch(() => known.delete(key));
  return read;
}

/** One range. `rough` hears the first quarter of it as soon as that much is in, enough to draw a line. */
export async function readHistory(
  account: Address | undefined,
  range: RangeKey,
  start: bigint | undefined,
  rough?: (moments: Moment[]) => void,
): Promise<Moment[]> {
  const head = (await client.getBlockNumber({ cacheTime: 0 })) - BEHIND;
  const blocks = blocksFor(range, head, start);
  const some = blocks.filter((_, i) => i % COARSE === 0 || i === blocks.length - 1);
  const first = await Promise.all(some.map((b) => moment(account, b)));
  rough?.(first);
  return Promise.all(blocks.map((b) => moment(account, b)));
}

/** Every stock now and a day ago: what the Stocks list says about today. Two questions, not ninety-seven. */
export async function readDay(): Promise<{ now: Moment; before: Moment }> {
  const head = (await client.getBlockNumber({ cacheTime: 0 })) - BEHIND;
  const step = SPAN["1D"] / STEPS;
  const then = (head / step) * step - DAY;
  const [now, before] = await Promise.all([moment(undefined, head), moment(undefined, then)]);
  return { now, before };
}
