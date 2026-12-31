/** Narrowing down the activity that is already loaded (product.md §5.3). */

import type { ActivityItem } from "@app/shared";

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
  if (q.startsWith("0x") && q.length > 2) {
    return !!i.other?.toLowerCase().startsWith(q) || i.txHash.toLowerCase().startsWith(q);
  }
  const plain = (s: string) => s.toLowerCase().replaceAll(",", "");
  return plain(words).includes(plain(q));
}
