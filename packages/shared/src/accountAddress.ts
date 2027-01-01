/** Where an account lives, worked out from its two key hashes. Kept apart from signing: `/bring` needs only this. */

import { concatHex, encodeAbiParameters, getContractAddress, type Hex, keccak256 } from "viem";
import type { Address } from "./addresses";

/** The code every account has: a minimal proxy to the one implementation. Anything else isn't a Pouch account. */
export const accountCode = (implementation: Address): Hex =>
  concatHex(["0x363d3d373d3d3d363d73", implementation, "0x5af43d82803e903d91602b57fd5bf3"]);

/** The account's address for these keys. It is fixed before the account exists, so it can already be paid. */
export function accountAddress(factory: Address, implementation: Address, signerHash: Hex, recoveryHash: Hex): Address {
  const bytecode = concatHex(["0x3d602d80600a3d3981f3", accountCode(implementation)]);
  const salt = keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "bytes32" }], [signerHash, recoveryHash]));
  return getContractAddress({ opcode: "CREATE2", from: factory, salt, bytecode });
}
