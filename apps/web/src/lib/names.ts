/** Pouch names (technical.md §12.7): finding who "@ada" is, and choosing one's own. */

import {
  type Address,
  nameBelongs,
  nameIsGenuine,
  PouchApiError,
  type PouchName,
  type PqKey,
  SignedNameSchema,
  signPouchName,
} from "@app/shared";
import * as v from "valibot";
import { bytesToHex } from "viem";
import { client, readKeys } from "./chain";
import { call } from "./relay";
import type { StoredAccount } from "./vault";

const refuse = (code: string, message: string): never => {
  throw new PouchApiError(code, message, 0);
};
const read = (asked: string) =>
  call(SignedNameSchema, `/v1/names/${asked}`).catch((e: unknown) => {
    if (e instanceof PouchApiError && e.code === "NOT_FOUND") return null;
    throw e;
  });
const keysOf = (a: Address) =>
  readKeys(a).catch(() => refuse("OFFLINE", "X Layer couldn't be reached, so this name couldn't be checked."));

/** The account behind a name, proved on this device, or null when nobody has it. */
export async function findByName(name: string): Promise<Address | null> {
  const signed = await read(name);
  if (!signed) return null;
  const { owner } = signed.claim;
  if (!nameIsGenuine(name, signed, (await keysOf(owner))?.signerHash ?? null)) {
    refuse("SIGNATURE_INVALID", `We can't confirm who @${name} is, so Pouch won't pay it. Ask for their address.`);
  }
  return owner;
}

/** This account's name. `stale` when its key has been replaced since, so nobody can use the name until it's signed again. */
export async function ownName(account: Address): Promise<{ name: string; stale: boolean } | null> {
  const signed = await read(account);
  if (signed?.claim.owner !== account) return null;
  return { name: signed.claim.name, stale: !nameBelongs(signed, (await keysOf(account))?.signerHash ?? null) };
}

/** Signs and saves a name. An empty one gives the name up. */
export async function saveOwnName(account: StoredAccount, name: string, key: PqKey): Promise<void> {
  const { timestamp } = await client
    .getBlock()
    .catch(() => refuse("OFFLINE", "X Layer couldn't be reached. Nothing was changed."));
  const claim: PouchName = { owner: account.address, name, issuedAt: timestamp };
  await call(v.object({ ok: v.literal(true) }), "/v1/names", {
    claim,
    recoveryHash: account.recoveryHash,
    publicKey: bytesToHex(key.publicKey),
    signature: signPouchName(key, claim),
  });
}
