/** Narrowing down the activity that is already loaded (product.md §5.3). */

import { type ActivityItem, with0x } from "@app/shared";

export type Filter = "all" | "in" | "out" | "trades";
const KINDS: Record<Exclude<Filter, "all">, readonly ActivityItem["kind"][]> = {
  in: ["received"],
  out: ["paid", "sent"],
  trades: ["bought", "sold", "swapped", "rewrapped"],
};
/** What happened to the account without its owner asking, or that they must hear about (product.md §5.6). */
export const NOTABLE: readonly ActivityItem["kind"][] = [
  "received",
  "recovery-started",
  "recovery-stopped",
  "keys-changed",
];

/** `words` is what the row shows. A search also finds an address or a transaction by how it starts. */
export function matches(i: ActivityItem, words: string, filter: Filter, search: string): boolean {
  if (filter !== "all" && !KINDS[filter].includes(i.kind)) return false;
  const q = search.trim().toLowerCase();
  if (!q) return true;
  const address = with0x(q);
  if (address.startsWith("0x") && address.length > 2) {
    if (i.other?.toLowerCase().startsWith(address) || i.txHash.toLowerCase().startsWith(q)) return true;
    // "xko" can also be how a saved person's name starts.
    if (address === q) return false;
  }
  const plain = (s: string) => s.toLowerCase().replaceAll(",", "");
  return plain(words).includes(plain(q));
}
