/**
 * The account's history, read from X Layer itself. Its nodes return events only 100 blocks (100 seconds) at a time, but
 * they keep every past balance. An account's balances and counters can't change without a transaction, so comparing
 * them at a few blocks and narrowing in on the differences finds every 100-block window where something happened.
 */

import { type Address, CASH, quantumAccountAbi, STOCKS, WAD } from "@app/shared";
import {
  decodeEventLog,
  encodeFunctionData,
  erc20Abi,
  type Hex,
  type Log,
  multicall3Abi,
  parseAbi,
  parseAbiItem,
} from "viem";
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

const TOKENS: readonly Address[] = [...Object.values(CASH), ...STOCKS.flatMap((s) => [s.token, s.xStock])];
const COUNTERS = ["nonce", "recoveryNonce", "recoveryReadyAt"] as const;

/** Every listed balance and the account's counters at one block, as one comparable string. */
async function stateAt(account: Address, blockNumber: bigint): Promise<string> {
  const balance = encodeFunctionData({ abi: erc20Abi, functionName: "balanceOf", args: [account] });
  const calls = [
    ...TOKENS.map((target) => ({ target, allowFailure: true, callData: balance })),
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

/*//////////////////////////////////////////////////////////////
                          READING EVENTS
//////////////////////////////////////////////////////////////*/

export interface ActivityItem {
  id: string;
  /**
   * paid: they got dollars. sent: they got the holding itself. sold: stock became your own cash. swapped: stock became
   * another stock. bought: your cash became stock. rewrapped: a stock changed between its plain and wrapped forms.
   */
  kind:
    | "paid"
    | "sent"
    | "sold"
    | "swapped"
    | "bought"
    | "rewrapped"
    | "received"
    | "recovery-started"
    | "recovery-stopped"
    | "keys-changed";
  txHash: Hex;
  block: bigint;
  index: number;
  /** Unix seconds. */
  time: number;
  token?: Address;
  /** Raw units of `token`. */
  amount?: bigint;
  fee?: bigint;
  /** Set when the fee was in another token than `token`. */
  feeToken?: Address;
  /** Who was paid, or who paid. */
  other?: Address;
  /** The stocks sold to raise the money, and the dollars each one raised if that is known. */
  sold?: { stock: Address; raw: bigint; raised?: bigint }[];
  /** The dollars a purchase spent. */
  spent?: { token: Address; raw: bigint };
  /** Shares per wrapped token when it happened (18 decimals), by token. */
  rates?: Record<Address, bigint>;
  /** When a recovery that was started can finish. */
  readyAt?: number;
}

type Raw = Omit<ActivityItem, "time" | "rates">;
type AnyLog = Pick<Log, "address" | "topics" | "data" | "transactionHash" | "logIndex" | "blockNumber">;
const listed = new Set<string>(TOKENS);
const low = (a: string) => a.toLowerCase() as Address;
const isCash = (token: Address) => Object.values<Address>(CASH).includes(token);
const NOBODY: Address = "0x0000000000000000000000000000000000000000";
interface Converted {
  tokenIn: Address;
  tokenOut: Address;
  via: Address;
  amountIn: bigint;
  amountOut: bigint;
}

/** Each stock sold, once, even when its plain and wrapped forms were both used. */
function soldIn(trades: readonly Converted[]) {
  const sold = new Map<Address, { stock: Address; raw: bigint; raised: bigint }>();
  for (const { tokenIn: stock, amountIn, amountOut } of trades) {
    if (isCash(stock)) continue;
    const s = sold.get(stock) ?? { stock, raw: 0n, raised: 0n };
    sold.set(stock, { stock, raw: s.raw + amountIn, raised: s.raised + amountOut });
  }
  return [...sold.values()];
}

/**
 * Turns the logs of one or more transactions into what happened. Only listed tokens and amounts above zero count, so
 * fake tokens and "address poisoning" transfers never appear.
 */
export function readLogs(account: Address, logs: readonly AnyLog[]): Raw[] {
  const out: Raw[] = [];
  const byTx = new Map<string, Map<number, AnyLog>>();
  for (const l of logs) {
    const tx = l.transactionHash as string;
    const m = byTx.get(tx) ?? new Map<number, AnyLog>();
    byTx.set(tx, m.set(l.logIndex as number, l));
  }
  for (const [tx, m] of byTx) {
    const all = [...m.values()].sort((a, b) => (a.logIndex as number) - (b.logIndex as number));
    const sales = new Map<string, { stock: Address; pool: Address; raw: bigint }>();
    const conversions = new Map<string, Converted[]>();
    const fees = new Map<string, { feeToken: Address; fee: bigint }>();
    const own = all
      .filter((l) => low(l.address) === account)
      .flatMap((l) => {
        try {
          return [{ l, e: decodeEventLog({ abi: quantumAccountAbi, topics: l.topics, data: l.data }) }];
        } catch {
          return [];
        }
      });
    for (const { e } of own) {
      if (e.eventName === "Sold") {
        sales.set(e.args.paymentId, { stock: low(e.args.stock), pool: low(e.args.pool), raw: e.args.sold });
      } else if (e.eventName === "FeePaid") {
        fees.set(e.args.paymentId, { feeToken: low(e.args.token), fee: e.args.amount });
      } else if (e.eventName === "Converted") {
        const { paymentId, tokenIn, tokenOut, via, amountIn, amountOut } = e.args;
        const step = { tokenIn: low(tokenIn), tokenOut: low(tokenOut), via: low(via), amountIn, amountOut };
        conversions.set(paymentId, [...(conversions.get(paymentId) ?? []), step]);
      }
    }
    const add = (l: AnyLog, rest: Pick<Raw, "kind"> & Partial<Raw>) =>
      out.push({
        id: `${tx}:${l.logIndex}`,
        txHash: tx as Hex,
        block: l.blockNumber as bigint,
        index: l.logIndex as number,
        ...rest,
      });
    for (const { l, e } of own) {
      if (e.eventName === "Paid") {
        const { amount, fee } = e.args;
        const token = low(e.args.token);
        const other = low(e.args.to);
        const sale = sales.get(e.args.paymentId);
        const steps = conversions.get(e.args.paymentId) ?? [];
        const trades = steps.filter((s) => s.via !== s.tokenIn && s.via !== s.tokenOut);
        const kept = other === account;
        const kind = kept
          ? isCash(token)
            ? "sold"
            : trades.length
              ? trades.every((s) => isCash(s.tokenIn))
                ? "bought"
                : "swapped"
              : "rewrapped"
          : isCash(token)
            ? "paid"
            : "sent";
        const sold = sale ? [{ stock: sale.stock, raw: sale.raw, raised: amount + fee }] : soldIn(trades);
        // A purchase starts by spending its dollars.
        const [first] = trades;
        const spent = kind === "bought" && first ? { token: first.tokenIn, raw: first.amountIn } : undefined;
        // A swap signs the least it accepts. What it brought in is in its last step, before a fee in the same token.
        const got = steps.reduce((n, s) => (s.tokenOut === token ? n + s.amountOut : n), 0n);
        add(l, {
          kind,
          token,
          amount:
            kind === "swapped" || kind === "bought" || kind === "rewrapped"
              ? got - (fees.has(e.args.paymentId) ? 0n : fee)
              : amount,
          fee,
          other,
          ...fees.get(e.args.paymentId),
          ...(sold.length ? { sold } : {}),
          ...(spent ? { spent } : {}),
        });
      } else if (e.eventName === "RecoveryStarted") {
        add(l, { kind: "recovery-started", readyAt: Number(e.args.readyAt) }); // r1-ok: a time
      } else if (e.eventName === "RecoveryCancelled") add(l, { kind: "recovery-stopped" });
      else if (e.eventName === "KeysSet") add(l, { kind: "keys-changed" });
    }
    const pools = new Set([...sales.values()].map((s) => s.pool));
    // Wrapping creates new tokens, which arrive from the zero address.
    for (const s of [...conversions.values()].flat()) pools.add(s.via).add(NOBODY);
    for (const l of all) {
      if (!listed.has(low(l.address))) continue;
      try {
        const { args } = decodeEventLog({ abi: erc20Abi, eventName: "Transfer", topics: l.topics, data: l.data });
        const from = low(args.from);
        // What a sale's or a conversion's own pool or wrapper sends is part of it, not money received.
        if (low(args.to) !== account || from === account || pools.has(from) || args.value === 0n) continue;
        add(l, { kind: "received", token: low(l.address), amount: args.value, other: from });
      } catch {
        // Not a transfer.
      }
    }
  }
  return out.sort((a, b) => (a.block === b.block ? b.index - a.index : a.block < b.block ? 1 : -1));
}

const transfer = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
const vaultAbi = parseAbi(["function convertToAssets(uint256 shares) view returns (uint256)"]);

async function itemsIn(account: Address, w: Range): Promise<ActivityItem[]> {
  const span = { fromBlock: w.from + 1n, toBlock: w.to };
  const [incoming, own] = await Promise.all([
    client.getLogs({ ...span, address: [...TOKENS], event: transfer, args: { to: account } }),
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
