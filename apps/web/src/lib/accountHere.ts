/** Which account this browser has, and nothing that could open it. `/bring` reads this and never the vault. */

import { type Address, accountAddress, FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS } from "@app/shared";
import type { Hex } from "viem";

export const STORE = "pouch.account";

export interface AccountRecord {
  v: 1;
  address: Address;
  signerHash: Hex;
  recoveryHash: Hex;
  /** Set when the key was replaced by recovery, so the address no longer follows from the keys: which factory made it. */
  recovered?: Address;
}

/** An address made for an earlier version of the contracts must never be shown as somewhere to send money. */
export function isCurrent(a: AccountRecord | null): a is AccountRecord {
  if (a?.v !== 1) return false;
  if (a.recovered) return a.recovered === FACTORY_ADDRESS;
  return (
    accountAddress(FACTORY_ADDRESS, IMPLEMENTATION_ADDRESS, a.signerHash, a.recoveryHash).toLowerCase() === a.address
  );
}

export function addressHere(): Address | null {
  try {
    const a = JSON.parse(localStorage.getItem(STORE) ?? "null") as AccountRecord | null;
    return isCurrent(a) ? a.address : null;
  } catch {
    return null;
  }
}
