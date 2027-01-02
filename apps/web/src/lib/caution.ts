/**
 * What someone should know before a payment that can't be undone (product.md §5.3, §10.5.3, §10.6), worked out from the
 * exact instruction they are about to sign (R18). Each needs their own tick before the confirm button works.
 */

import {
  type Address,
  accountCode,
  findLookalike,
  IMPLEMENTATION_ADDRESS,
  needsSecondConfirmation,
  PouchApiError,
  worthUsdc,
} from "@app/shared";
import { type Asset, client } from "./chain";
import { type Order, terms } from "./order";
import { savedPeople } from "./saved";

const KEY = "pouch.paid";
const KEPT = 200;
const ADDRESS = /^0x[0-9a-f]{40}$/;

/** Addresses this browser has paid, newest first. They stay in this browser. */
export function paidBefore(): Address[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((a): a is Address => typeof a === "string" && ADDRESS.test(a)) : [];
  } catch {
    return [];
  }
}
export function rememberPaid(to: Address): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([to, ...paidBefore().filter((a) => a !== to)].slice(0, KEPT)));
  } catch {
    // Not remembered. The next payment is then treated as a first one.
  }
}

const FINAL = "Payments can't be reversed. Pouch support will never ask you to send money.";

export type Held = Pick<Asset, "token" | "multiplierWad" | "valueUsdcRaw" | "shareE8">;

/** What the order delivers in dollars, or null for a stock nobody can price now. */
function worth(o: Order, held: readonly Held[]): bigint | null {
  if (o.kind === "sale") return o.sale.amount;
  const { token, amount } = o.kind === "payment" ? o.payment : o.conversion;
  const a = held.find((h) => h.token === token);
  return worthUsdc(token, amount, a?.shareE8 ? { shareE8: a.shareE8, multiplierWad: a.multiplierWad } : undefined);
}

/** A delegated wallet (EIP-7702) is still a person's own address. */
const isContract = (code: string | undefined) =>
  !!code && code.toLowerCase() !== accountCode(IMPLEMENTATION_ADDRESS).toLowerCase() && !/^0xef0100/i.test(code);

/** Throws when X Layer can't say what the recipient is: that must never read as "nothing to worry about". */
export async function cautionsFor(self: Address, o: Order, held: readonly Held[]): Promise<string[]> {
  const { to } = terms(o);
  if (to === self) return [];
  const code = await client.getCode({ address: to }).catch(() => {
    throw new PouchApiError("OFFLINE", "X Layer couldn't be checked, so nothing was signed. Try again.", 0);
  });
  const people = savedPeople();
  const paid = paidBefore();
  const known = paid.includes(to) || people.some((p) => p.address === to);
  const found: string[] = [];
  const twin = known ? undefined : findLookalike(to, [...people.map((p) => p.address), ...paid]);
  if (twin) {
    const whose = people.find((p) => p.address === twin)?.name;
    const like = whose ? `${whose}'s address` : "an address you've paid before";
    found.push(`This looks like ${like}, but it's a different one. Check every character.`);
  }
  if (isContract(code)) {
    found.push("This address is a contract, not a person's wallet. If it can't send money on, the money is lost.");
  }
  const amountUsdc = worth(o, held);
  const holdingsValueUsdc = held.reduce((n, a) => n + (a.valueUsdcRaw ?? 0n), 0n);
  const why =
    amountUsdc === null
      ? "UNPRICED"
      : needsSecondConfirmation({ amountUsdc, holdingsValueUsdc, firstPaymentToAddress: !paid.includes(to) });
  if (why === "LARGE") found.push(`This is more than a fifth of what you hold. ${FINAL}`);
  if (why === "FIRST_TO_ADDRESS") found.push(`First payment to this address. ${FINAL}`);
  if (why === "UNPRICED") found.push(`There's no price for this right now, so check the amount yourself. ${FINAL}`);
  return found;
}
