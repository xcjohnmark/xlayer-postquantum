/** Reading back what the indexer copied (technical.md §13.1). Amounts leave as the decimal strings they are kept as. */

import type { Address } from "@app/shared";
import type { Hex } from "viem";
import type { Database } from "./env";
import { type Cursor, readCursor } from "./indexer";

const PAGE = 50;

interface Kept {
  id: string;
  address: Address;
  kind: string;
  token: Address | null;
  raw_amount: string | null;
  fee_token: Address | null;
  fee_raw: string | null;
  other: Address | null;
  payment_id: Hex | null;
  detail: string;
  block_number: number;
  block_time_ms: number;
  tx_hash: Hex;
  log_index: number;
}

const finality = (block: number, c: Cursor | null) =>
  !c || block > c.safe_block ? "unsafe" : block > c.final_block ? "safe" : "finalized";

/** The account's own history, newest first. `covers` says which blocks nothing is missing from. */
export async function history(db: Database, account: Address, before: string | null) {
  const at = /^(\d{1,12}):(\d{1,6})$/.exec(before ?? "");
  const block = at ? Number(at[1]) : Number.MAX_SAFE_INTEGER; // r1-ok: a block number
  const [cursor, watched, page] = await Promise.all([
    readCursor(db),
    db.prepare("SELECT watched_from FROM account WHERE address = ?1").bind(account).first<{ watched_from: number }>(),
    db
      .prepare(
        `SELECT * FROM activity WHERE address = ?1 AND (block_number, log_index) < (?2, ?3)
         ORDER BY block_number DESC, log_index DESC LIMIT ?4`,
      )
      .bind(account, block, at ? Number(at[2]) : 0, PAGE + 1) // r1-ok: a position in a block
      .all<Kept>(),
  ]);
  const items = page.results.slice(0, PAGE);
  const oldest = items.at(-1);
  return {
    covers: cursor && watched ? { from: watched.watched_from, to: cursor.read_to } : null,
    items: items.map((r) => ({
      id: r.id,
      kind: r.kind,
      txHash: r.tx_hash,
      block: r.block_number,
      timeMs: r.block_time_ms,
      finality: finality(r.block_number, cursor),
      token: r.token,
      rawAmount: r.raw_amount,
      feeToken: r.fee_token ?? (r.fee_raw === null ? null : r.token),
      feeRaw: r.fee_raw,
      other: r.other,
      paymentId: r.payment_id,
      ...(JSON.parse(r.detail) as object),
    })),
    next: page.results.length > PAGE && oldest ? `${oldest.block_number}:${oldest.log_index}` : null,
  };
}

/**
 * Every payment made with this ID. Each account can use an ID once, and anyone can work out a request's ID, so the
 * caller must compare the payer, recipient, token and amount with what it expects.
 */
export async function payments(db: Database, paymentId: Hex) {
  const [cursor, { results }] = await Promise.all([
    readCursor(db),
    db
      .prepare("SELECT * FROM activity WHERE payment_id = ?1 ORDER BY block_number, log_index LIMIT ?2")
      .bind(paymentId, PAGE)
      .all<Kept>(),
  ]);
  return {
    payments: results.map((r) => ({
      payer: r.address,
      recipient: r.other,
      token: r.token,
      rawAmount: r.raw_amount,
      txHash: r.tx_hash,
      block: r.block_number,
      timeMs: r.block_time_ms,
      finality: finality(r.block_number, cursor),
    })),
  };
}
