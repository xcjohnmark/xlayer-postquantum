/**
 * Signing in to Pouch's server (technical.md §10.4), for the few things it keeps for a person. It is signed with the
 * account's own post-quantum key, and it can never move money: the account accepts only its own instructions.
 */

import * as v from "valibot";
import { type Hex, hashTypedData } from "viem";
import { type Address, XLAYER_CHAIN_ID } from "./addresses";
import { Addr, bytes, Raw } from "./relay";

/** How long the server's one-time code can be used. */
export const SIGN_IN_SECONDS = 300n;

export interface SignIn {
  account: Address;
  /** The server's one-time code. */
  nonce: Hex;
  /** Unix seconds. */
  issuedAt: bigint;
}

export const hashSignIn = (message: SignIn): Hex =>
  hashTypedData({
    domain: { name: "Pouch", version: "1", chainId: XLAYER_CHAIN_ID, verifyingContract: message.account },
    types: {
      SignIn: [
        { name: "account", type: "address" },
        { name: "nonce", type: "bytes32" },
        { name: "issuedAt", type: "uint64" },
      ],
    },
    primaryType: "SignIn",
    message,
  });

export const SignInSchema = v.object({
  account: Addr,
  nonce: bytes(32),
  issuedAt: v.pipe(
    Raw,
    v.check((n) => n < 2n ** 64n),
  ),
  /** With the key's own hash it gives the account's address, which proves the key before the account exists. */
  recoveryHash: bytes(32),
  publicKey: bytes(1952),
  signature: bytes(3309),
});
