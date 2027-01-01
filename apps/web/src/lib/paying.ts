/** What can pay, how much of it, and who may be paid: the rules behind every money screen, with no screen in them. */

import {
  type Address,
  type AmountInput,
  amountValue,
  CASH,
  canReceive,
  checkAddress,
  pouchFee,
  rawFromShares,
  stockByToken,
} from "@app/shared";
import type { Asset } from "./chain";
import { reach, type Source } from "./convert";

/**
 * One form, three jobs. "/pay": the other person always gets dollars, from cash or by selling just enough stock.
 * "/send": they get the holding itself. "/sell": stock becomes your own cash.
 */
export type MoveScreen = "/pay" | "/send" | "/sell";

/** Leaves out what would be listed as "0": less than a cent, or less than a millionth of a stock. */
export const worthListing = (a: Pick<Asset, "kind" | "raw">) => a.raw >= (a.kind === "cash" ? 10_000n : 10n ** 12n);

export const usable = (screen: MoveScreen, a: Asset): boolean =>
  worthListing(a) && (screen !== "/sell" || a.kind === "stock");

/** The dollars one stock is sold for: whichever its pool holds. */
export const cashFor = (a: Source): Address =>
  a.kind === "cash" ? a.token : CASH[stockByToken(a.stock as Address)?.poolCash ?? "usdc"];

/** The most that can be sent and still leave the fee. */
export function maxSendable(raw: bigint): bigint {
  let x = (raw * 10_000n) / 10_050n;
  while (x > 0n && x + pouchFee(x) > raw) x -= 1n;
  return x;
}

/** The most dollars a holding can deliver after the sale's tolerance and the fee. */
export const maxFrom = (a: Source): bigint => maxSendable(reach(a, cashFor(a)));

/** "Pay from everything" always pays in USDC: every other holding is at most one exchange away from it. */
export const maxFromAll = (held: readonly Source[]): bigint =>
  maxSendable(held.reduce((n, a) => n + reach(a, CASH.usdc), 0n));

/** Home's number: what Pay can deliver from each holding, added up. */
export const spendableOf = (held: readonly Source[]): bigint =>
  held.filter(worthListing).reduce((n, a) => n + maxFrom(a), 0n);

/** Raw units for what was typed. Shares round up, so the recipient is never short. */
export function typedRaw(input: AmountInput, a: Pick<Asset, "kind" | "multiplierWad">): bigint {
  const { value } = amountValue(input);
  return a.kind === "cash" ? value : rawFromShares(value, a.multiplierWad);
}

/** Why this address can't be paid, in words, or undefined when it can (or nothing is typed yet). */
export function recipientError(to: string, self: string): string | undefined {
  if (!to) return undefined;
  const r = checkAddress(to);
  if (!r.ok) {
    return r.reason === "BAD_CHECKSUM" ? "This address has a typo. Copy it again." : "That isn't an X Layer address.";
  }
  if (r.address === self) return "This is your own account.";
  return canReceive(r.address)
    ? undefined
    : "This is a token or system contract, not a person. Money sent here would be lost.";
}

/** What a scanned code asked for, passed after the # so it never leaves this device. */
export function fromHash(hash: string): { to: string; amount: string } {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const to = checkAddress(p.get("to") ?? "");
  const amount = p.get("usd") ?? "";
  return { to: to.ok ? to.checksummed : "", amount: /^\d{1,9}(\.\d{1,6})?$/.test(amount) ? amount : "" };
}
