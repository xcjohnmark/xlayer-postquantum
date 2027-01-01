/**
 * Payments whose result isn't known yet (R20). Each is kept on this device from just before it is sent until the
 * account itself says what happened, so closing the app or losing the connection can't lead someone to pay twice.
 * An account takes one instruction for each number, so a new payment signed with the same number as an earlier one is
 * safe: only one of the two can go through. What has to be caught is an earlier one that already did.
 */

import { type Address, PouchApiError, quantumAccountAbi } from "@app/shared";
import type { Hex } from "viem";
import { client } from "./chain";

export interface Pending {
  account: Address;
  paymentId: Hex;
  /** Decimal strings: this is kept as JSON. */
  nonce: string;
  deadline: string;
  /** What it was, in words: "payment of $5.00 USDC". */
  what: string;
  /** Refused, as far as we know. Still checked, because anyone holding a signed payment can deliver it. */
  refused?: boolean;
}
/** paid: the account made it. dead: it never can be. open: it still could be. */
export type Outcome = "paid" | "dead" | "open";

const PREFIX = "pouch.sent.";
const HEX32 = /^0x[0-9a-f]{64}$/;
/** Payments a screen is already following, so they aren't announced twice. */
const followed = new Set<Hex>();

export const follow = (id: Hex) => void followed.add(id);
export const unfollow = (id: Hex) => void followed.delete(id);
export const isFollowed = (id: Hex) => followed.has(id);

/** One entry for each payment, so two open tabs can't overwrite each other's. */
export function remember(p: Pending): void {
  try {
    localStorage.setItem(PREFIX + p.paymentId, JSON.stringify(p));
  } catch {
    throw new PouchApiError("STORAGE", "This browser couldn't keep a record of the payment, so it wasn't sent.", 0);
  }
}
export const forget = (id: Hex) => localStorage.removeItem(PREFIX + id);

export function remembered(account: Address): Pending[] {
  const found: Pending[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(PREFIX)) continue;
    try {
      const p = JSON.parse(localStorage.getItem(key) ?? "") as Pending;
      const whole = HEX32.test(p.paymentId) && /^\d+$/.test(p.nonce) && /^\d+$/.test(p.deadline);
      if (whole && p.account === account) found.push(p);
    } catch {
      // Not something this app wrote.
    }
  }
  return found;
}

/** What the account says about each, all at one block. Throws when it can't be read: that is never "not paid". */
export async function outcomes(
  account: Address,
  list: readonly Pending[],
): Promise<{ pending: Pending; is: Outcome }[]> {
  if (!list.length) return [];
  const block = await client.getBlock();
  const at = { address: account, abi: quantumAccountAbi, blockNumber: block.number } as const;
  const made = !!(await client.getCode({ address: account, blockNumber: block.number }));
  const nonce = made ? await client.readContract({ ...at, functionName: "nonce" }) : 0n;
  return Promise.all(
    list.map(async (pending) => {
      const paid = made && (await client.readContract({ ...at, functionName: "paid", args: [pending.paymentId] }));
      const over = nonce > BigInt(pending.nonce) || block.timestamp > BigInt(pending.deadline);
      return { pending, is: paid ? "paid" : over ? "dead" : "open" } as const;
    }),
  );
}

/**
 * Called with a new instruction's number before anyone can sign it. It may go ahead only when every earlier payment
 * either can't happen any more or shares that number.
 */
export async function clearToSign(account: Address, nonce: bigint): Promise<void> {
  const seen = await outcomes(account, remembered(account)).catch(() => {
    throw new PouchApiError("OFFLINE", "We couldn't check your last payment, so nothing was signed. Try again.", 0);
  });
  const paid = seen.filter((s) => s.is === "paid");
  for (const s of seen) if (s.is !== "open") forget(s.pending.paymentId);
  if (paid[0]) {
    const text = `Your earlier ${paid[0].pending.what} went through. Only continue if you want to make another one.`;
    throw new PouchApiError("ALREADY_PAID", text, 0);
  }
  if (seen.some((s) => s.is === "open" && BigInt(s.pending.nonce) !== nonce)) {
    throw new PouchApiError("PENDING", "Your last payment is still being confirmed. Try again in a moment.", 0);
  }
}
