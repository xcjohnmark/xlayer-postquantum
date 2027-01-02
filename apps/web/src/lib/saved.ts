/** People this device has paid and named (product.md §5.3). The list stays in this browser. */

import { type Address, canReceive, checkAddress } from "@app/shared";

const KEY = "pouch.saved";
export const MAX_NAME = 40;

export interface Saved {
  address: Address;
  name: string;
}

export function savedPeople(): Saved[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Saved[];
    return list.flatMap(({ address, name }) => {
      const a = checkAddress(address);
      return a.ok && canReceive(a.address) && typeof name === "string" ? [{ address: a.address, name }] : [];
    });
  } catch {
    return [];
  }
}
const write = (list: Saved[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Not saved. Paying still works.
  }
};
/** One name for each address: saving it again renames it. */
export function savePerson(address: Address, name: string): void {
  const clean = name.trim().slice(0, MAX_NAME);
  if (!clean) return;
  const others = savedPeople().filter((s) => s.address !== address);
  write([...others, { address, name: clean }].sort((a, b) => a.name.localeCompare(b.name, "en")));
}
export const forgetPerson = (address: Address) => write(savedPeople().filter((s) => s.address !== address));
