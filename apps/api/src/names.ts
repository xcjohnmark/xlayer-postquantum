/** Pouch names (technical.md §12.7). The signature is the permission, so no session is needed. */

import {
  type Address,
  accountCode,
  checkAddress,
  hashPouchName,
  IMPLEMENTATION_ADDRESS,
  NAME_SECONDS,
  nameBelongs,
  nameFrom,
  nameProblem,
  nameShape,
  quantumAccountAbi,
  SignedNameSchema,
  toWire,
  verifierCall,
  verifierSaysYes,
} from "@app/shared";
import { batchedReader } from "./chain";
import type { Env } from "./env";
import { body, Refused } from "./http";

/** Nobody else gets a name someone just gave up, so money meant for them can't go to a stranger. */
export const KEPT = 30 * 86_400_000;
/** One account can't keep many names from others by changing its own again and again. */
const CHANGES = 3;
const taken = () => new Refused("NAME_TAKEN", "Someone has this name, or one that looks like it. Try another.", 409);

export async function saveName(request: Request, env: Env): Promise<{ ok: true }> {
  const signed = await body(SignedNameSchema, request);
  const { owner, name, issuedAt } = signed.claim;
  const now = Date.now();
  const problem = name ? nameProblem(name) : undefined;
  if (problem) throw new Refused("NAME_NOT_ALLOWED", problem);
  const age = BigInt(Math.floor(now / 1_000)) - issuedAt; // r1-ok: a time
  if (age > NAME_SECONDS || age < -NAME_SECONDS) {
    throw new Refused("QUOTE_EXPIRED", "That took too long. Please confirm it again.");
  }

  const reader = batchedReader(env.RPC_URL);
  const [code, answer] = await Promise.all([
    reader.getCode({ address: owner }),
    reader.call(verifierCall(signed.publicKey, hashPouchName(signed.claim), signed.signature)),
  ]).catch(() => {
    throw new Refused("NETWORK", "X Layer couldn't be reached. Nothing was changed.", 502);
  });
  if (code !== accountCode(IMPLEMENTATION_ADDRESS)) {
    throw new Refused("NO_ACCOUNT", "You can choose a name after your first payment.", 409);
  }
  const signerHash = await reader
    .readContract({ address: owner, abi: quantumAccountAbi, functionName: "signerHash" })
    .catch(() => {
      throw new Refused("NETWORK", "X Layer couldn't be reached. Nothing was changed.", 502);
    });
  if (!nameBelongs(signed, signerHash) || !verifierSaysYes(answer.data)) {
    throw new Refused("SIGNATURE_INVALID", "This isn't signed by the account it names.");
  }

  const { results: mine } = await env.DB.prepare(
    "SELECT name, shape, issued_at, released_at FROM pouch_name WHERE address = ?1",
  )
    .bind(owner)
    .all<{ name: string; shape: string; issued_at: number; released_at: number | null }>();
  // Sent twice because its answer was lost.
  if (mine.some((m) => m.name === name && m.released_at === null && BigInt(m.issued_at) === issuedAt)) {
    return { ok: true };
  }
  // Claims are public, so anyone could send an old one again.
  if (mine.some((m) => BigInt(m.issued_at) >= issuedAt)) {
    throw new Refused("WRONG_NONCE", "A newer change was already made. Look at your name again.", 409);
  }
  const shape = nameShape(name);
  const given = mine.filter((m) => m.released_at !== null && m.released_at > now - KEPT && m.shape !== shape);
  const current = mine.find((m) => m.released_at === null);
  if (name && current && current.shape !== shape && given.length >= CHANGES) {
    throw new Refused("LIMIT_REACHED", "You've changed your name a lot lately. Try again in a few weeks.", 429);
  }
  const seconds = Number(issuedAt); // r1-ok: a time
  const release = env.DB.prepare(
    "UPDATE pouch_name SET released_at = ?2, issued_at = ?3 WHERE address = ?1 AND released_at IS NULL",
  ).bind(owner, now, seconds);
  if (!name) {
    await release.run();
    return { ok: true };
  }
  const held = await env.DB.prepare("SELECT address, released_at FROM pouch_name WHERE name = ?1 OR shape = ?2")
    .bind(name, shape)
    .all<{ address: Address; released_at: number | null }>();
  if (held.results.some((h) => h.address !== owner && (h.released_at === null || h.released_at > now - KEPT))) {
    throw taken();
  }
  await env.DB.batch([
    env.DB.prepare(
      "DELETE FROM pouch_name WHERE shape = ?1 AND (address = ?2 OR (released_at IS NOT NULL AND released_at <= ?3))",
    ).bind(shape, owner, now - KEPT),
    release,
    env.DB.prepare("INSERT INTO pouch_name (name, shape, address, signed, issued_at) VALUES (?1, ?2, ?3, ?4, ?5)").bind(
      name,
      shape,
      owner,
      toWire(signed),
      seconds,
    ),
  ]).catch((e) => {
    // Two people asked at the same moment. The database keeps the first.
    throw /UNIQUE/i.test(String(e)) ? taken() : e;
  });
  return { ok: true };
}

/** Who a name pays, or the name an address has, with the signature that proves it. */
export async function readName(asked: string, env: Env): Promise<unknown> {
  const address = checkAddress(asked);
  const key = address.ok ? address.address : nameFrom(asked);
  const row =
    key &&
    (await env.DB.prepare(
      `SELECT signed FROM pouch_name WHERE ${address.ok ? "address" : "name"} = ?1 AND released_at IS NULL`,
    )
      .bind(key)
      .first<{ signed: string }>());
  if (!row) throw new Refused("NOT_FOUND", "Nobody has this name.", 404);
  return JSON.parse(row.signed);
}
