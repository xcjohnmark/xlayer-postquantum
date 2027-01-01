/**
 * Turns X Layer's events into an account's history. The wallet and the server's indexer both use this, so they can't
 * tell the same payment differently.
 */

import { type Address, decodeEventLog, erc20Abi, type Hex, type Log } from "viem";
import { quantumAccountAbi } from "./abi/quantumAccount";
import { CASH, STOCKS } from "./addresses";

/** Every token Pouch shows: the dollars, and each stock in both its forms. */
export const LISTED_TOKENS: readonly Address[] = [
  ...Object.values(CASH),
  ...STOCKS.flatMap((s) => [s.token, s.xStock]),
];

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
  /** Set on anything the account signed that moved money. */
  paymentId?: Hex;
  nonce?: bigint;
}

/** What the logs alone say. The time and the rates come from elsewhere. */
export type RawActivity = Omit<ActivityItem, "time" | "rates">;
type Raw = RawActivity;
export type AnyLog = Pick<Log, "address" | "topics" | "data" | "transactionHash" | "logIndex" | "blockNumber">;
const listed = new Set<string>(LISTED_TOKENS);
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
          paymentId: e.args.paymentId,
          nonce: e.args.nonce,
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
