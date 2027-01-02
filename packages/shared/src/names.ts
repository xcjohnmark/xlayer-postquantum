/**
 * Pouch names (technical.md §12.7): "@ada" instead of an address. The owner's account signs the name with its
 * post-quantum key, and the payer's device checks that, so the server can't point a name at an account that didn't
 * ask for it.
 */

import * as v from "valibot";
import { type Hex, hashTypedData } from "viem";
import { type Address, STOCKS, XLAYER_CHAIN_ID } from "./addresses";
import { canReceive } from "./addressSafety";
import { type PqKey, signDigest, verifyDigest } from "./quantum";
import { Addr, bytes, Raw } from "./relay";
import { keyBelongs } from "./request";

export const MAX_POUCH_NAME = 20;
/** How old a signed name may be when it is sent. An older one could be a copy of something since changed. */
export const NAME_SECONDS = 600n;

export interface PouchName {
  owner: Address;
  /** Without the "@". Empty gives up the name the account has. */
  name: string;
  /** Unix seconds. The newest one counts. */
  issuedAt: bigint;
}

/** No account accepts this as an instruction, so it can never move money. */
export const hashPouchName = (message: PouchName): Hex =>
  hashTypedData({
    domain: { name: "Pouch", version: "1", chainId: XLAYER_CHAIN_ID, verifyingContract: message.owner },
    types: {
      PouchName: [
        { name: "owner", type: "address" },
        { name: "name", type: "string" },
        { name: "issuedAt", type: "uint64" },
      ],
    },
    primaryType: "PouchName",
    message,
  });
export const signPouchName = (key: PqKey, n: PouchName): Hex => signDigest(key, hashPouchName(n));

/** What someone typed as a name ("@Ada " is "ada"), or null when it can't be one. */
export function nameFrom(text: string): string | null {
  const s = text.trim().replace(/^@/, "").toLowerCase();
  return /^(?!0x|xko)[a-z0-9](?:-?[a-z0-9]){2,19}$/.test(s) && s.length <= MAX_POUCH_NAME ? s : null;
}

/** Names that look alike share this: "p0uch", "po-uch" and "pouch" are one. */
export const nameShape = (name: string): string =>
  name
    .replace(/-/g, "")
    .replace(/rn/g, "m")
    .replace(/vv/g, "w")
    .replace(/0/g, "o")
    .replace(/[1i]/g, "l")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/7/g, "t")
    .replace(/8/g, "b");

/** Refused anywhere in a name: they'd pass for Pouch or the companies behind what it holds. */
const NOT_INSIDE = ["pouch", "support", "official", "admin", "xlayer", "xstock", "backed"].map(nameShape);
const NOT_WHOLE = new Set(
  [
    ...["okx", "okb", "help", "helpdesk", "security", "team", "staff", "bank", "wallet", "cash", "recovery", "refund"],
    ...["usdc", "usdg", "usdt", "usdt0", "circle", "tether", "paxos", "chainlink", "uniswap", "everyone", "nobody"],
    ...STOCKS.flatMap((s) => [s.ticker.toLowerCase(), s.ticker.toLowerCase().replace(/x$/, "")]),
  ].map(nameShape),
);

/** Why this can't be a Pouch name, in words, or undefined when it can. */
export function nameProblem(text: string): string | undefined {
  const typed = text.trim().replace(/^@/, "").toLowerCase();
  if (typed.startsWith("0x") || nameShape(typed).startsWith("xko")) {
    return "A name can't start with 0x or XKO, because addresses do.";
  }
  const name = nameFrom(text);
  if (!name) return "Use 3 to 20 letters and numbers. A hyphen can go between them.";
  const shape = nameShape(name);
  return NOT_WHOLE.has(shape) || NOT_INSIDE.some((w) => shape.includes(w))
    ? "This name is kept back, so nobody can pose as Pouch or another company."
    : undefined;
}

export const SignedNameSchema = v.object({
  claim: v.object({
    owner: Addr,
    name: v.pipe(
      v.string(),
      v.check((s) => s === "" || nameFrom(s) === s),
    ),
    issuedAt: v.pipe(
      Raw,
      v.check((n) => n < 2n ** 64n),
    ),
  }),
  recoveryHash: bytes(32),
  publicKey: bytes(1952),
  signature: bytes(3309),
});
export type SignedName = v.InferOutput<typeof SignedNameSchema>;

/** Whether the account's key, the one it holds on X Layer now, signed this. Only accounts that exist have names. */
export const nameBelongs = (s: SignedName, signerHash: Hex | null): boolean =>
  signerHash !== null && canReceive(s.claim.owner) && keyBelongs(s, s.claim.owner, signerHash);

/** The whole check, on the payer's device, before a name is used. */
export const nameIsGenuine = (name: string, s: SignedName, signerHash: Hex | null): boolean =>
  s.claim.name === name &&
  nameFrom(name) === name &&
  nameBelongs(s, signerHash) &&
  verifyDigest(s.publicKey, hashPouchName(s.claim), s.signature);
