/**
 * The account's history, read from X Layer itself. Its nodes return events only 100 blocks (100 seconds) at a time, but
 * they keep every past balance. An account's balances and counters can't change without a transaction, so comparing
 * them at a few blocks and narrowing in on the differences finds every 100-block window where something happened.
 */

import { type ActivityItem, type Address, LISTED_TOKENS, quantumAccountAbi, readLogs, STOCKS, WAD } from "@app/shared";
import { encodeFunctionData, erc20Abi, multicall3Abi, parseAbi, parseAbiItem } from "viem";
import { client } from "./chain";

/** No account is older than this: the accounts' factory went live after it. */
export const FIRST_BLOCK = 79_878_000n;
/** The most blocks one event request may cover. */
const SPAN = 100n;
/** How many windows one page looks for, and how many requests may run at once. */
const PAGE = 10;
const PARALLEL = 16;
/** Stay a moment behind the newest block, which not every node behind the address has yet. */
const BEHIND = 2n;

/*//////////////////////////////////////////////////////////////
                         FINDING CHANGES
//////////////////////////////////////////////////////////////*/

/** Something changed after block `from`, by block `to`. */
export interface Range {
  from: bigint;
  to: bigint;
}

/**
 * The newest `limit` windows of at most 100 blocks in which `read` changed, newest first, and whether older ones remain.
 * `read` must differ across any range where something happened.
 */
export async function findChanges(
  range: Range,
  read: (block: bigint) => Promise<string>,
  limit = PAGE,
): Promise<{ windows: Range[]; more: boolean }> {
  const seen = new Map<bigint, Promise<string>>();
  const at = (block: bigint) => {
    const known = seen.get(block) ?? read(block);
    seen.set(block, known);
    return known;
  };
  if (range.to <= range.from || (await at(range.from)) === (await at(range.to))) return { windows: [], more: false };
  let open = [range];
  let more = false;
  while (open.some((r) => r.to - r.from > SPAN)) {
    const wide = open.filter((r) => r.to - r.from > SPAN).length;
    const share = BigInt(PARALLEL) / BigInt(wide);
    const parts = share > 2n ? share : 2n;
    const next = await Promise.all(
      open.map(async (r) => {
        const size = r.to - r.from;
        if (size <= SPAN) return [r];
        const step = (size + parts - 1n) / parts;
        const cuts: bigint[] = [];
        for (let b = r.from; b < r.to; b += step) cuts.push(b);
        cuts.push(r.to);
        const values = await Promise.all(cuts.map(at));
        return cuts
          .slice(1)
          .map((to, i) => ({ from: cuts[i] as bigint, to, changed: values[i] !== values[i + 1] }))
          .filter((c) => c.changed)
          .map(({ from, to }) => ({ from, to }))
          .reverse();
      }),
    );
    const all = next.flat();
    more ||= all.length > limit;
    open = all.slice(0, limit);
  }
  return { windows: open, more };
}

const COUNTERS = ["nonce", "recoveryNonce", "recoveryReadyAt"] as const;

/** Every listed balance and the account's counters at one block, as one comparable string. */
async function stateAt(account: Address, blockNumber: bigint): Promise<string> {
  const balance = encodeFunctionData({ abi: erc20Abi, functionName: "balanceOf", args: [account] });
  const calls = [
    ...LISTED_TOKENS.map((target) => ({ target, allowFailure: true, callData: balance })),
    ...COUNTERS.map((functionName) => ({
      target: account,
      allowFailure: true,
      callData: encodeFunctionData({ abi: quantumAccountAbi, functionName }),
    })),
  ];
  // One call, not viem's `multicall`: that turns an unreachable node into "every balance failed", which would read as
  // an empty history. This throws instead.
  const out = await client.readContract({
    address: client.chain.contracts.multicall3.address,
    abi: multicall3Abi,
    functionName: "aggregate3",
    args: [calls],
    blockNumber,
  });
  // A missing contract and a zero balance are the same thing here.
  return out.map((r) => (r.success && r.returnData !== "0x" ? BigInt(r.returnData).toString() : "0")).join();
}

const transfer = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
const vaultAbi = parseAbi(["function convertToAssets(uint256 shares) view returns (uint256)"]);

async function itemsIn(account: Address, w: Range): Promise<ActivityItem[]> {
  const span = { fromBlock: w.from + 1n, toBlock: w.to };
  const [incoming, own] = await Promise.all([
    client.getLogs({ ...span, address: [...LISTED_TOKENS], event: transfer, args: { to: account } }),
    client.getLogs({ ...span, address: account }),
  ]);
  const raw = readLogs(account, [...incoming, ...own]);
  return Promise.all(
    raw.map(async (r) => {
      const moved = [...(r.sold ?? []).map((x) => x.stock), r.token, r.feeToken];
      const wrapped = STOCKS.filter((s) => moved.includes(s.token));
      const [block, ...rates] = await Promise.all([
        client.getBlock({ blockNumber: r.block }),
        ...wrapped.map(async (s): Promise<[Address, bigint]> => {
          const rate = await client.readContract({
            address: s.token,
            abi: vaultAbi,
            functionName: "convertToAssets",
            args: [WAD],
            blockNumber: r.block,
          });
          return [s.token, rate];
        }),
      ]);
      return { ...r, time: Number(block.timestamp), rates: Object.fromEntries(rates) }; // r1-ok: a time
    }),
  );
}

/*//////////////////////////////////////////////////////////////
                             THE FEED
//////////////////////////////////////////////////////////////*/

export interface Feed {
  items: ActivityItem[];
  /** Something older than the last item is still to be read. */
  more: boolean;
  /** The blocks read so far. */
  read: Range;
}

const feeds = new Map<Address, Feed>();

/** The newest page of activity within a range of blocks. */
export async function readRange(account: Address, range: Range): Promise<Feed> {
  const { windows, more } = await findChanges(range, (b) => stateAt(account, b));
  const items = (await Promise.all(windows.map((w) => itemsIn(account, w)))).flat();
  return { items, more, read: { from: more ? (windows.at(-1)?.from ?? range.from) : range.from, to: range.to } };
}

/** The newest activity. Later calls read only what came since. Kept in memory, never stored. */
export async function readActivity(account: Address): Promise<Feed> {
  const known = feeds.get(account);
  const head = (await client.getBlockNumber({ cacheTime: 0 })) - BEHIND;
  if (known && head <= known.read.to) return known;
  const fresh = await readRange(account, { from: known?.read.to ?? FIRST_BLOCK, to: head });
  // More new activity than one page holds: start again from the newest, so the feed never has a hole in it.
  const feed =
    known && !fresh.more
      ? { items: [...fresh.items, ...known.items], more: known.more, read: { from: known.read.from, to: head } }
      : fresh;
  feeds.set(account, feed);
  return feed;
}

export async function loadOlder(account: Address): Promise<Feed> {
  const known = feeds.get(account) ?? (await readActivity(account));
  if (!known.more) return known;
  const older = await readRange(account, { from: FIRST_BLOCK, to: known.read.from });
  const now = feeds.get(account) ?? known;
  const feed = {
    items: [...now.items, ...older.items],
    more: older.more,
    read: { from: older.read.from, to: now.read.to },
  };
  feeds.set(account, feed);
  return feed;
}
