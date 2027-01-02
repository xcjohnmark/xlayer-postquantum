/**
 * Copies what happens to Pouch accounts from X Layer into the database, once a minute (technical.md §15).
 *
 * Blocks past the safe point can still change, and a node can answer before it has the newest ones. So everything after
 * the last safe block is read again on every run, and whatever the new reading doesn't contain is removed.
 */

import {
  type Address,
  type AnyLog,
  FACTORY_ADDRESS,
  LISTED_TOKENS,
  matchRequest,
  quantumAccountAbi,
  quantumAccountFactoryAbi,
  type RawActivity,
  readLogs,
  requestPaymentId,
  SignedRequestSchema,
} from "@app/shared";
import * as v from "valibot";
import { type Hex, parseAbiItem } from "viem";
import type { BatchedReader } from "./chain";
import type { Database, Env, Statement } from "./env";
import { KEPT } from "./names";
import { askBox } from "./requests";

const JOB = "indexer";
/** The most blocks X Layer's public node searches at once. */
const SPAN = 100n;
/** Windows in one run. X Layer makes about 60 blocks a minute, so a missed hour is caught up in under ten runs. */
const WINDOWS = 5n;
/** The newest blocks may not have reached every node behind the public address yet. */
const BEHIND = 2n;
/** Recipients in one log search. */
const GROUP = 1_000;

const EVENTS = new Set([
  "Paid",
  "Sold",
  "Converted",
  "FeePaid",
  "KeysSet",
  "RecoveryStarted",
  "RecoveryCancelled",
  "AccountCreated",
]);
const events = [...quantumAccountAbi, ...quantumAccountFactoryAbi].filter(
  (x): x is Extract<typeof x, { type: "event" }> => x.type === "event" && EVENTS.has(x.name),
);
const transfer = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
const low = (a: string) => a.toLowerCase() as Address;
const num = (n: bigint) => Number(n); // r1-ok: block numbers and times, never money

export interface Cursor {
  last_block: number;
  last_block_hash: Hex;
  read_to: number;
  safe_block: number;
  final_block: number;
  updated_at: number;
}
export const readCursor = (db: Database) => db.prepare("SELECT * FROM cursor WHERE job = ?1").bind(JOB).first<Cursor>();

/**
 * Starts watching an account that has just signed in. A run may be under way with the list as it was, so nothing is
 * promised about the blocks that run could still read.
 */
export const watch = (db: Database, account: Address, now: number): Statement =>
  db
    .prepare(
      `INSERT INTO account (address, watched_from, created_at)
       SELECT ?1, coalesce((SELECT read_to FROM cursor WHERE job = ?2), 0) + ?3, ?4 WHERE true
       ON CONFLICT (address) DO NOTHING`,
    )
    .bind(account, JOB, num(SPAN * WINDOWS) + 1, now);

type Log = AnyLog & { blockHash: Hex | null; blockTimestamp?: bigint | Hex | null | undefined };
export interface Row extends RawActivity {
  address: Address;
  blockHash: Hex;
  timeMs: number;
}

export interface Run {
  from: bigint;
  to: bigint;
  /** Blocks up to here can no longer change. */
  final: bigint;
  reorg: boolean;
  rows: Row[];
}

/** One run. Null while there is nothing to do yet. `start` is the block the factory was deployed in. */
export async function indexOnce(
  db: Database,
  chain: BatchedReader,
  start: bigint,
  now = Date.now(),
): Promise<Run | null> {
  const cursor = await readCursor(db);
  const [head, safe, final, at] = await Promise.all([
    chain.getBlock(),
    chain.getBlock({ blockTag: "safe" }),
    chain.getBlock({ blockTag: "finalized" }),
    cursor ? chain.getBlock({ blockNumber: BigInt(cursor.last_block) }) : null,
  ]);
  let last = cursor ? BigInt(cursor.last_block) : start - 1n;
  // A block that was safe has been replaced. Everything after the final point is read again.
  const reorg = !!cursor && at?.hash !== cursor.last_block_hash;
  if (reorg && final.number < last) last = final.number;
  const from = last + 1n;
  const newest = head.number - BEHIND;
  const to = newest < last + SPAN * WINDOWS ? newest : last + SPAN * WINDOWS;
  if (to < from) return null;

  const { results } = await db.prepare("SELECT address FROM account").all<{ address: Address }>();
  const accounts = new Set(results.map((r) => r.address));
  const created = new Map<Address, bigint>();
  const rows: Row[] = [];
  for (let a = from; a <= to; a += SPAN) {
    const span = { fromBlock: a, toBlock: a + SPAN - 1n < to ? a + SPAN - 1n : to };
    const own = await chain.getLogs({ ...span, events });
    for (const l of own) {
      if (low(l.address) !== FACTORY_ADDRESS || l.eventName !== "AccountCreated" || !l.args.account) continue;
      const account = low(l.args.account);
      accounts.add(account);
      created.set(account, l.blockNumber);
    }
    const known = [...accounts];
    const groups: Address[][] = [];
    for (let i = 0; i < known.length; i += GROUP) groups.push(known.slice(i, i + GROUP));
    const incoming = await Promise.all(
      groups.map((to) => chain.getLogs({ ...span, address: [...LISTED_TOKENS], event: transfer, args: { to } })),
    );
    // Any contract can log an event that looks like a payment. Only accounts our factory made are believed.
    const byAccount = new Map<Address, Log[]>();
    const add = (account: Address, l: Log) => byAccount.set(account, [...(byAccount.get(account) ?? []), l]);
    for (const l of own) if (accounts.has(low(l.address))) add(low(l.address), l);
    for (const l of incoming.flat()) if (l.args.to) add(low(l.args.to), l);
    for (const [account, logs] of byAccount) rows.push(...(await rowsOf(chain, account, logs)));
  }

  const settled = to < safe.number ? to : safe.number;
  // Nothing is safe yet beyond what was already read: only the unsafe part is refreshed.
  const nextLast = settled > last ? settled : last;
  const lastBlock =
    nextLast === safe.number ? safe : nextLast === head.number ? head : await chain.getBlock({ blockNumber: nextLast });
  await db.batch([
    ...[...created].map(([address, block]) =>
      db
        .prepare(
          `INSERT INTO account (address, watched_from, created_at) VALUES (?1, ?2, ?3)
           ON CONFLICT (address) DO UPDATE SET watched_from = min(watched_from, excluded.watched_from)
           WHERE excluded.watched_from < watched_from`,
        )
        .bind(address, num(block), now),
    ),
    db
      .prepare(
        `DELETE FROM activity WHERE block_number BETWEEN ?1 AND ?2 AND id NOT IN (SELECT value FROM json_each(?3))`,
      )
      .bind(num(from), num(to), JSON.stringify(rows.map((r) => r.id))),
    insertRows(db, rows),
    db
      .prepare(
        `INSERT INTO cursor (job, last_block, last_block_hash, read_to, safe_block, final_block, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
         ON CONFLICT (job) DO UPDATE SET last_block = excluded.last_block, last_block_hash = excluded.last_block_hash,
           read_to = excluded.read_to, safe_block = excluded.safe_block, final_block = excluded.final_block,
           updated_at = excluded.updated_at`,
      )
      .bind(JOB, num(nextLast), lastBlock.hash, num(to), num(safe.number), num(final.number), now),
  ]);
  return { from, to, final: final.number, reorg, rows };
}

async function rowsOf(chain: BatchedReader, address: Address, logs: readonly Log[]): Promise<Row[]> {
  const byId = new Map(logs.map((l) => [`${l.transactionHash}:${l.logIndex}`, l]));
  return Promise.all(
    readLogs(address, logs).map(async (r) => {
      const log = byId.get(r.id) as Log;
      // X Layer's node puts the time in the log. Not every node does.
      const seconds = log.blockTimestamp ?? (await chain.getBlock({ blockNumber: r.block })).timestamp;
      return { ...r, address, blockHash: log.blockHash as Hex, timeMs: num(BigInt(seconds)) * 1_000 };
    }),
  );
}

const asText = (_: string, x: unknown) => (typeof x === "bigint" ? x.toString() : x);

/** One statement however many rows there are. A row whose block was replaced is corrected, others are left alone. */
function insertRows(db: Database, rows: readonly Row[]): Statement {
  const wire = rows.map((r) => ({
    ...r,
    block: num(r.block),
    detail: JSON.stringify({ sold: r.sold, spent: r.spent, readyAt: r.readyAt }, asText),
  }));
  return db
    .prepare(
      `INSERT INTO activity (id, address, kind, token, raw_amount, fee_token, fee_raw, other, payment_id, nonce, detail,
         block_number, block_hash, block_time_ms, tx_hash, log_index)
       SELECT value->>'id', value->>'address', value->>'kind', value->>'token', value->>'amount', value->>'feeToken',
         value->>'fee', value->>'other', value->>'paymentId', value->>'nonce', value->>'detail', value->>'block',
         value->>'blockHash', value->>'timeMs', value->>'txHash', value->>'index'
       FROM json_each(?1) WHERE true
       ON CONFLICT (id) DO UPDATE SET block_number = excluded.block_number, block_hash = excluded.block_hash,
         block_time_ms = excluded.block_time_ms
       WHERE block_hash <> excluded.block_hash`,
    )
    .bind(JSON.stringify(wire, asText));
}

/** Marks requests paid from what was just read, for payers whose app closed before it could say so. */
export async function settleRequests(env: Env, rows: readonly Row[]): Promise<number> {
  const paid = rows.filter((r) => r.kind === "paid" || r.kind === "sent");
  if (!paid.length) return 0;
  const { results } = await env.DB.prepare(
    `SELECT request_id, recipient, reusable FROM payment_request
     WHERE recipient IN (SELECT value FROM json_each(?1)) LIMIT 500`,
  )
    .bind(JSON.stringify([...new Set(paid.map((r) => r.other))]))
    .all<{ request_id: Hex; recipient: Address; reusable: number }>();
  let n = 0;
  for (const p of paid) {
    const { token, other: to, amount, paymentId, nonce } = p;
    if (!token || !to || amount === undefined || !paymentId || nonce === undefined) continue;
    const found = results.find(
      (q) =>
        q.recipient === to &&
        requestPaymentId(q.request_id, { reusable: !!q.reusable }, p.address, nonce) === paymentId,
    );
    const kept = found && (await askBox(env, found.request_id));
    if (!found || !kept) continue;
    // The ID alone proves nothing: anyone can work it out and pay a cent with it.
    const { request } = v.parse(SignedRequestSchema, kept.signed);
    if (!matchRequest({ token, to, amount, paymentId, nonce }, found.request_id, request, p.address)) continue;
    await askBox(env, found.request_id, {
      do: "paid",
      payment: { txHash: p.txHash, payer: p.address, amount: amount.toString() },
    });
    n++;
  }
  return n;
}

const WEEK = 7 * 86_400_000;
/** Once a day: what has expired goes, so the database stays within the free plan. */
export const cleanUp = (db: Database, now = Date.now()) =>
  db.batch([
    db.prepare("DELETE FROM sign_in_nonce WHERE expires_at <= ?1").bind(now),
    db.prepare("DELETE FROM session WHERE expires_at <= ?1").bind(now),
    db.prepare("DELETE FROM payment_request WHERE expires_at <= ?1").bind(now - WEEK),
    // A paid checkout stays: it is the business's record of the order.
    db.prepare("DELETE FROM checkout WHERE tx_hash IS NULL AND expires_at <= ?1").bind(now - WEEK),
    db.prepare("DELETE FROM webhook_event WHERE created_at <= ?1").bind(now - WEEK),
    db.prepare("DELETE FROM pouch_name WHERE released_at <= ?1").bind(now - KEPT),
  ]);
